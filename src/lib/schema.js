// ── Canonical quiz/category/domain schema — THE single authority ───────────
// This module is the ONLY producer of quiz JSON on both server and client
// (plan-docs/phase-04.5-json-consistency-plan.md). Every emitted quiz object
// carries its full ancestor chain inline: { id, type, domainSlug, level,
// categorySlug, source, isBuiltIn, userId } + variant fields.
//
// Constraints:
// - Pure ESM, zero deps, zero `@/` imports — must be relative-importable from
//   server.js (plain Node) AND from Vite-bundled client code.
// - Lightweight: no browser globals, no Node core modules that break bundling.
//
// Naming rule (locked): wire/local shape is camelCase (domainSlug, level,
// categorySlug, userId); SQLite columns stay snake_case (node_slug, difficulty,
// category, user_id). Only this module translates between the two.

export const LEVELS = ['beginner', 'intermediate', 'advanced'];
export const QUIZ_TYPES = ['mcq', 'fill-blank'];
export const TIERS = ['free', 'trial', 'pro'];
export const SYSTEM_USER_ID = '';

// System/builtin content owner marker. Kept as '' (not null) to match the
// existing DB DEFAULT lineage; ownership guards treat '' as falsy.
export const SOURCES = ['builtin', 'custom'];

export function isBuiltIn(source) {
  return source === 'builtin';
}

// Single slug normalizer (same rules as server.js normalizeNodeSlug): lowercase,
// collapse non-alphanumeric runs to '-', trim dashes. Empty result → fallback.
export function normalizeSlug(value, fallback = '') {
  const slug = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || fallback || '';
}

function tryParse(value) {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

const isNonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0;

// Resolve a field across every naming that has ever existed on the wire.
const pick = (input, ...keys) => {
  for (const key of keys) {
    const value = input?.[key];
    if (value !== undefined && value !== null) return value;
  }
  return undefined;
};

// ── Quiz canonicalization ──────────────────────────────────────────────────
// normalizeQuizToWire accepts a raw DB row (snake_case, possibly JSON-encoded
// blobs) OR a legacy/local object (nodeSlug / difficulty / category / user_id)
// and returns the canonical flat quiz. `kind` is forced by the thin wrappers
// normalizeMcqToWire / normalizeFillBlankToWire; otherwise it is inferred from
// input.type or the presence of template/answers.

export function normalizeQuizToWire(input, kind) {
  const sourceRaw = tryParse(pick(input, 'source') ?? 'custom');
  const source = SOURCES.includes(sourceRaw) ? sourceRaw : 'custom';
  const type =
    kind === 'mcq' || kind === 'fill-blank'
      ? kind
      : QUIZ_TYPES.includes(input?.type)
        ? input.type
        : input && (input.template !== undefined || input.answers !== undefined)
          ? 'fill-blank'
          : 'mcq';

  const base = {
    id: String(pick(input, 'id') ?? ''),
    type,
    domainSlug: normalizeSlug(pick(input, 'domainSlug', 'nodeSlug', 'node_slug'), 'javascript'),
    level: LEVELS.includes(pick(input, 'level', 'difficulty')) ? pick(input, 'level', 'difficulty') : 'beginner',
    categorySlug: normalizeSlug(pick(input, 'categorySlug', 'category'), 'general'),
    source,
    isBuiltIn: isBuiltIn(source),
    userId: String(pick(input, 'userId', 'user_id') ?? SYSTEM_USER_ID) || SYSTEM_USER_ID,
    requiredTier: TIERS.includes(pick(input, 'requiredTier', 'required_tier')) ? pick(input, 'requiredTier', 'required_tier') : 'free',
  };

  if (type === 'mcq') {
    return {
      ...base,
      question: tryParse(pick(input, 'question')),
      options: tryParse(pick(input, 'options')),
      correctIndex: Number.isInteger(pick(input, 'correctIndex')) ? pick(input, 'correctIndex') : 0,
      explanation: tryParse(pick(input, 'explanation')),
    };
  }

  const answers = tryParse(pick(input, 'answers'));
  const wordBank = tryParse(pick(input, 'wordBank'));
  return {
    ...base,
    instruction: tryParse(pick(input, 'instruction')),
    template: String(pick(input, 'template') ?? ''),
    answers: Array.isArray(answers) ? answers : [],
    wordBank: Array.isArray(wordBank) ? wordBank : [],
    explanation: tryParse(pick(input, 'explanation')),
    codeSnippet: String(pick(input, 'codeSnippet', 'code_snippet') ?? ''),
  };
}

export function normalizeMcqToWire(input) {
  return normalizeQuizToWire(input, 'mcq');
}

export function normalizeFillBlankToWire(input) {
  return normalizeQuizToWire(input, 'fill-blank');
}

// Strict canonicalizer for POST bodies / editor JSON. Runs the same mapping but
// throws on unknown enums or missing ancestors — canonical inputs only.
export function parseQuizFromWire(input) {
  if (!input || typeof input !== 'object') {
    throw new Error('Quiz must be an object.');
  }
  const type = pick(input, 'type');
  if (!QUIZ_TYPES.includes(type)) {
    throw new Error(`Quiz type must be one of: ${QUIZ_TYPES.join(', ')}.`);
  }
  const level = pick(input, 'level', 'difficulty');
  if (!LEVELS.includes(level)) {
    throw new Error(`Quiz level must be one of: ${LEVELS.join(', ')}.`);
  }
  if (!isNonEmptyString(pick(input, 'domainSlug', 'nodeSlug', 'node_slug'))) {
    throw new Error('Quiz domainSlug is required.');
  }
  if (!isNonEmptyString(pick(input, 'categorySlug', 'category'))) {
    throw new Error('Quiz categorySlug is required.');
  }
  return normalizeQuizToWire(input, type);
}

// Serialize a stored cell the way server.js historically handed value/object:
// objects → JSON.stringify, plain strings pass through unchanged.
const stringifyCell = (value) => {
  if (value !== null && typeof value === 'object') return JSON.stringify(value);
  return value;
};

// Map a canonical quiz to a DB INSERT shape. Returns { kind, columns, values }.
// Columns match the existing table DDL (server.js custom_questions 507-510 /
// fill_blank_questions 607-609); localized objects are JSON.stringify'd.
export function quizToDb(quiz) {
  if (quiz?.type === 'mcq') {
    return {
      kind: 'mcq',
      columns: ['id', 'category', 'question', 'options', 'correctIndex', 'explanation', 'difficulty', 'node_slug', 'source', 'user_id', 'required_tier'],
      values: [
        quiz.id,
        quiz.categorySlug,
        stringifyCell(quiz.question),
        stringifyCell(quiz.options),
        quiz.correctIndex,
        stringifyCell(quiz.explanation),
        quiz.level,
        quiz.domainSlug,
        quiz.source,
        quiz.userId,
        quiz.requiredTier || 'free',
      ],
    };
  }

  return {
    kind: 'fill_blank',
    columns: ['id', 'category', 'difficulty', 'codeSnippet', 'instruction', 'template', 'answers', 'wordBank', 'explanation', 'node_slug', 'source', 'user_id', 'required_tier'],
    values: [
      quiz.id,
      quiz.categorySlug || 'general',
      quiz.level || 'beginner',
      quiz.codeSnippet || '',
      stringifyCell(quiz.instruction),
      quiz.template,
      stringifyCell(quiz.answers),
      stringifyCell(quiz.wordBank),
      stringifyCell(quiz.explanation),
      quiz.domainSlug,
      quiz.source,
      quiz.userId,
      quiz.requiredTier || 'free',
    ],
  };
}

// ── Category canonicalization ──────────────────────────────────────────────
export function categoryToWire(row) {
  const source = SOURCES.includes(r(row?.source)) ? r(row?.source) : 'custom';
  return {
    slug: String(pick(row, 'slug') ?? ''),
    label: String(pick(row, 'label') ?? ''),
    domainSlug: normalizeSlug(pick(row, 'domainSlug', 'nodeSlug', 'node_slug'), 'javascript'),
    source,
    isBuiltIn: isBuiltIn(source),
    userId: String(pick(row, 'userId', 'user_id') ?? SYSTEM_USER_ID) || SYSTEM_USER_ID,
  };
}

export function categoryToDb(category) {
  return {
    slug: normalizeSlug(category?.slug),
    label: String(category?.label ?? ''),
    domainSlug: normalizeSlug(category?.domainSlug, 'javascript'),
    source: category?.source || 'custom',
    userId: String(category?.userId ?? SYSTEM_USER_ID) || SYSTEM_USER_ID,
  };
}

// ── Domain canonicalization ────────────────────────────────────────────────
export function domainToWire(row) {
  const source = SOURCES.includes(r(row?.source)) ? r(row?.source) : 'builtin';
  return {
    slug: normalizeSlug(pick(row, 'slug')),
    label: String(pick(row, 'label') ?? ''),
    isDefault: Boolean(pick(row, 'isDefault', 'is_default')),
    source,
    isBuiltIn: isBuiltIn(source),
    userId: String(pick(row, 'userId', 'user_id') ?? SYSTEM_USER_ID) || SYSTEM_USER_ID,
    createdAt: String(pick(row, 'createdAt', 'created_at') ?? ''),
  };
}

export function domainToDb(domain) {
  return {
    slug: normalizeSlug(domain?.slug),
    label: String(domain?.label ?? domain?.slug ?? ''),
    isDefault: Boolean(domain?.isDefault),
    source: domain?.source || 'builtin',
    userId: String(domain?.userId ?? SYSTEM_USER_ID) || SYSTEM_USER_ID,
    createdAt: String(domain?.createdAt ?? new Date().toISOString()),
  };
}

// ── History ────────────────────────────────────────────────────────────────

export function historyToWire(row) {
  return {
    id: String(row.id ?? ''),
    score: Number(row.score ?? 0),
    correct: Number(row.correct ?? 0),
    total: Number(row.total ?? 0),
    date: String(row.date ?? ''),
    level: pick(row, 'level', 'difficulty') || 'beginner',
    categorySlug: normalizeSlug(pick(row, 'categorySlug', 'category'), 'general'),
    domainSlug: normalizeSlug(pick(row, 'domainSlug', 'nodeSlug', 'node_slug'), 'javascript'),
  };
}

export function historyToDb(result) {
  return {
    difficulty: pick(result, 'level', 'difficulty') || 'beginner',
    category: pick(result, 'categorySlug', 'category') || 'general',
    node_slug: normalizeSlug(pick(result, 'domainSlug', 'nodeSlug', 'node_slug'), 'javascript'),
  };
}

// ── Hierarchical document ──────────────────────────────────────────────────
// Locked shape (phase-04.5 §"Hierarchical document"):
//   { domain, categories[], levels: { level: { categories: { slug: { category, quizzes[] } } } } }
// `levels` is a FILTER axis: a category appears under each level that has ≥1
// quiz; zero-quiz categories stay visible only in the flat `categories` catalog.

export function buildQuizBankDocument({ domain, categories, quizzes }) {
  const categoryBySlug = new Map((categories || []).map((c) => [c.slug, c]));

  const levels = {};
  for (const level of LEVELS) {
    const byCategory = {};
    for (const quiz of quizzes || []) {
      if (quiz.level !== level) continue;
      const slug = quiz.categorySlug;
      if (!byCategory[slug]) {
        const category = categoryBySlug.get(slug);
        if (!category) continue; // quiz with a category not in the catalog — skip
        byCategory[slug] = { category, quizzes: [] };
      }
      byCategory[slug].quizzes.push(quiz);
    }
    if (Object.keys(byCategory).length > 0) {
      levels[level] = { categories: byCategory };
    }
  }

  return { domain, categories: categories || [], levels };
}

export function flattenQuizBankDocument(doc) {
  const quizzes = [];
  for (const level of LEVELS) {
    const categories = doc?.levels?.[level]?.categories ?? {};
    for (const { quizzes: levelQuizzes } of Object.values(categories)) {
      quizzes.push(...(levelQuizzes || []));
    }
  }
  return { domain: doc?.domain ?? null, categories: doc?.categories ?? [], quizzes };
}

// Internal helper: read a possibly-null row safely.
function r(value) {
  return value ?? '';
}
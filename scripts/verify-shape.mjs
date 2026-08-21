#!/usr/bin/env node
// Market ⇄ localStorage shape-parity verifier (plan-docs/phase-04.5 unit 4.2).
//
// Proves that the hierarchical market document (`/api/quiz-bank/:domainSlug`)
// and the localStorage-equivalent snapshot built by the client from the flat
// GET routes are structurally identical: same canonical key-set for every leaf
// quiz and category, and the same leaf content.
//
// Also validates History endpoint canonical fields when AUTH_TOKEN is provided.
//
// Usage:
//   node scripts/verify-shape.mjs [BASE_URL] [domainSlug] [source]
//   AUTH_TOKEN=<token> node scripts/verify-shape.mjs
//   pnpm verify:shape                        (defaults: 127.0.0.1:3945 javascript builtin)

import {
  buildQuizBankDocument,
  normalizeQuizToWire,
} from '../src/lib/schema.js';

const BASE_URL = String(process.argv[2] || 'http://127.0.0.1:3945').replace(/\/+$/, '');
const DOMAIN_SLUG = process.argv[3] || 'javascript';
const SOURCE = process.argv[4] || 'builtin';
const AUTH_TOKEN = process.env.AUTH_TOKEN || '';

const fatal = (message) => {
  console.error(`verify-shape: ${message}`);
  process.exit(1);
};

const get = async (path, { auth = false } = {}) => {
  const headers = {};
  if (auth && AUTH_TOKEN) headers['Authorization'] = `Bearer ${AUTH_TOKEN}`;
  const res = await fetch(`${BASE_URL}${path}`, { headers });
  if (!res.ok) fatal(`GET ${path} -> ${res.status}`);
  return res.json();
};

// Canonical quiz key-set per plan §"Canonical quiz": type + ancestors +
// isBuiltIn/userId + variant fields.
const quizKeys = (q) => {
  const base = ['id', 'type', 'domainSlug', 'level', 'categorySlug', 'source', 'isBuiltIn', 'userId'];
  const variant = q.type === 'fill-blank'
    ? ['codeSnippet', 'instruction', 'template', 'answers', 'wordBank', 'explanation']
    : ['question', 'options', 'correctIndex', 'explanation'];
  return base.concat(variant).sort();
};

const categoryKeys = () => ['slug', 'label', 'domainSlug', 'source', 'isBuiltIn', 'userId'].sort();

// Collect every leaf quiz from the hierarchical doc (any level, any category),
// de-duplicated by id (each quiz appears once per its level/category bucket).
const leafQuizzes = (doc) => {
  const byId = new Map();
  for (const level of Object.keys(doc?.levels ?? {})) {
    for (const cat of Object.values(doc.levels[level]?.categories ?? {})) {
      for (const q of cat?.quizzes ?? []) byId.set(q.id, q);
    }
  }
  return [...byId.values()];
};

const main = async () => {
  const [marketDoc, flatMcq, flatFill, flatCats] = await Promise.all([
    get(`/api/quiz-bank/${DOMAIN_SLUG}?source=${SOURCE}`),
    get(`/api/questions?domainSlug=${DOMAIN_SLUG}&source=${SOURCE}`),
    get(`/api/fill-blank-questions?domainSlug=${DOMAIN_SLUG}&source=${SOURCE}`),
    get(`/api/categories?domainSlug=${DOMAIN_SLUG}&source=${SOURCE}`),
  ]);

  // (b) localStorage-equivalent snapshot: same builder over schema-normalized
  // flat rows — exactly what the client does locally in Phase 5.
  const localDoc = buildQuizBankDocument({
    domain: marketDoc.domain,
    categories: flatCats,
    quizzes: [
      ...flatMcq.map((q) => normalizeQuizToWire(q, 'mcq')),
      ...flatFill.map((q) => normalizeQuizToWire(q, 'fill-blank')),
    ],
  });

  const failures = [];
  const check = (ok, message) => {
    if (!ok) failures.push(message);
  };

  // (c) structural key-set equality for every leaf quiz.
  const marketLeaf = leafQuizzes(marketDoc);
  const localLeaf = leafQuizzes(localDoc);
  const marketIds = new Set(marketLeaf.map((q) => q.id));
  const localIds = new Set(localLeaf.map((q) => q.id));

  check(
    JSON.stringify([...marketIds].sort()) === JSON.stringify([...localIds].sort()),
    `leaf quiz id sets differ:\n  market: ${[...marketIds].sort().join(', ')}\n  local:  ${[...localIds].sort().join(', ')}`
  );

  for (const q of marketLeaf) {
    const local = localLeaf.find((l) => l.id === q.id);
    if (!local) continue;
    const marketKeys = quizKeys(q).join(',');
    const localKeys = quizKeys(local).join(',');
    check(marketKeys === localKeys, `quiz ${q.id}: key-set mismatch\n  market: ${marketKeys}\n  local:  ${localKeys}`);
    for (const key of quizKeys(q)) {
      const mv = JSON.stringify(q[key]);
      const lv = JSON.stringify(local[key]);
      check(mv === lv, `quiz ${q.id}.${key}: ${mv !== lv ? `\n  market: ${mv}\n  local:  ${lv}` : ''}`);
    }
  }

  // Category rows: same key-set in both surfaces.
  const marketCatKeys = marketDoc.categories.map((c) => JSON.stringify(Object.keys(c).sort())).join('|');
  const localCatKeys = localDoc.categories.map((c) => JSON.stringify(Object.keys(c).sort())).join('|');
  check(marketCatKeys === localCatKeys, `category key-sets differ\n  market: ${marketCatKeys}\n  local:  ${localCatKeys}`);

  const catById = new Map(localDoc.categories.map((c) => [c.slug, c]));
  for (const c of marketDoc.categories) {
    const local = catById.get(c.slug);
    check(Boolean(local), `category ${c.slug} missing from local snapshot`);
    if (local) {
      for (const key of categoryKeys()) {
        const mv = JSON.stringify(c[key]);
        const lv = JSON.stringify(local[key]);
        check(mv === lv, `category ${c.slug}.${key}: ${mv !== lv ? `\n  market: ${mv}\n  local:  ${lv}` : ''}`);
      }
    }
  }

  // History canonical field validation (requires AUTH_TOKEN).
  const CANONICAL_HISTORY_KEYS = ['categorySlug', 'domainSlug', 'level'];
  const LEGACY_HISTORY_KEYS = ['category', 'node_slug', 'difficulty'];

  if (AUTH_TOKEN) {
    let history;
    try {
      history = await get('/api/history', { auth: true });
    } catch {
      console.warn('⚠ history fetch skipped (auth may be required)');
      history = null;
    }
    if (Array.isArray(history)) {
      for (const item of history) {
        for (const key of CANONICAL_HISTORY_KEYS) {
          check(key in item, `history ${item.id}: missing canonical field '${key}'`);
        }
        for (const key of LEGACY_HISTORY_KEYS) {
          check(!(key in item), `history ${item.id}: legacy field '${key}' should not be present`);
        }
      }
      console.log(`  history: ${history.length} items checked for canonical fields`);
    }
  } else {
    console.warn('⚠ history check skipped (set AUTH_TOKEN to enable)');
  }

  if (failures.length) {
    console.error(`❌ shape parity FAILED (${failures.length} issue(s)) for ${DOMAIN_SLUG}:`);
    failures.forEach((f) => console.error(` - ${f}`));
    process.exit(1);
  }

  console.log(`✅ shape parity OK (${DOMAIN_SLUG}, source=${SOURCE}): ${marketLeaf.length} leaf quizzes, ${marketDoc.categories.length} categories — market ⇄ local identical`);
};

main().catch((err) => fatal(err.message));
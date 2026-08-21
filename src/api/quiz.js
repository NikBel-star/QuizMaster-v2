import { getActiveQuizNodeSlug, normalizeQuizNodeSlug } from '../lib/quizNodes.js';
import { validateMcqQuestion, validateFillBlankQuestion } from '../lib/questionValidation.js';
import { normalizeQuizToWire } from '../lib/schema.js';
import { request } from './client/httpClient.js';
import { isAuthEnabled, isSignedIn } from './auth.js';

const CUSTOM_QUESTIONS_STORAGE_KEY = 'quiz_custom_questions_v1';
const CUSTOM_FILL_BLANK_STORAGE_KEY = 'quiz_custom_fill_blank_v1';

const isBrowser = () => typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

// Canonicalize a stored row (legacy localStorage payload or canonical wire) into
// the canonical quiz shape. Returns null when required ancestors are absent so
// the read path can skip malformed rows (Phase 5.1).
const toCanonicalQuiz = (raw, kind) => {
  const quiz = normalizeQuizToWire(raw, kind);
  const required = ['id', 'type', 'domainSlug', 'level', 'categorySlug', 'source', 'isBuiltIn', 'userId'];
  return required.every((key) => quiz[key] !== undefined && quiz[key] !== '' && quiz[key] !== null) ? quiz : null;
};

const readLocalCustomQuestions = () => {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_QUESTIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((question) => toCanonicalQuiz(question, 'mcq')).filter(Boolean);
  } catch {
    return [];
  }
};

const writeLocalCustomQuestions = (questions) => {
  if (!isBrowser()) return questions;
  window.localStorage.setItem(CUSTOM_QUESTIONS_STORAGE_KEY, JSON.stringify(questions));
  return questions;
};

const readLocalCustomFillBlankQuestions = () => {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_FILL_BLANK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((question) => toCanonicalQuiz(question, 'fill-blank')).filter(Boolean);
  } catch {
    return [];
  }
};

const writeLocalCustomFillBlankQuestions = (questions) => {
  if (!isBrowser()) return questions;
  window.localStorage.setItem(CUSTOM_FILL_BLANK_STORAGE_KEY, JSON.stringify(questions));
  return questions;
};

const mergeById = (items) => {
  const byId = new Map();
  for (const item of items) {
    if (!item?.id) continue;
    byId.set(String(item.id), item);
  }
  return Array.from(byId.values());
};

const resolveNodeSlug = (nodeSlug) => normalizeQuizNodeSlug(nodeSlug || getActiveQuizNodeSlug());

// Node filter uses domainSlug first, then legacy nodeSlug/node_slug (Phase 5.1).
const matchesNode = (item, resolvedNode) =>
  normalizeQuizNodeSlug(item.domainSlug ?? item.nodeSlug ?? item.node_slug ?? resolvedNode) === resolvedNode;

const matchesDifficulty = (q, difficulty) => difficulty === 'all' || (q.level ?? q.difficulty) === difficulty;

export async function getCustomQuestions(nodeSlug = getActiveQuizNodeSlug()) {
  const resolvedNode = resolveNodeSlug(nodeSlug);

  // Auth-aware: when signed in, the server is source of truth (Phase 4C).
  // Server returns only the user's own rows after Unit 4A scoping.
  // localStorage fallback only on network failure (offline-fallback).
  if (isAuthEnabled() && isSignedIn()) {
    try {
      const remote = await request(`/api/questions?nodeSlug=${encodeURIComponent(resolvedNode)}&source=custom`);
      return remote.filter((item) => matchesNode(item, resolvedNode));
    } catch {
      // Server unreachable — fall back to local cache (offline-fallback)
      return readLocalCustomQuestions().filter((item) => matchesNode(item, resolvedNode));
    }
  }

  // Anonymous / local-first mode: merge localStorage + remote (existing behavior).
  const local = readLocalCustomQuestions().filter((item) => matchesNode(item, resolvedNode));
  try {
    const remote = await request(`/api/questions?nodeSlug=${encodeURIComponent(resolvedNode)}&source=custom`);
    return mergeById([...local, ...remote]).filter((item) => matchesNode(item, resolvedNode));
  } catch (e) {
    console.error(e);
  }
  return local;
}

export async function getBuiltInMcqQuestions(difficulty = 'all', nodeSlug = getActiveQuizNodeSlug()) {
  try {
    const questions = await request(`/api/questions?nodeSlug=${encodeURIComponent(resolveNodeSlug(nodeSlug))}&source=builtin`);
    // Server emits canonical quizzes (Phase 2) — no `type`/`isBuiltIn` sprinkling.
    return questions.filter((q) => matchesDifficulty(q, difficulty));
  } catch (e) {
    console.error(e);
    return [];
  }
}

export async function saveCustomQuestion(question, nodeSlug = getActiveQuizNodeSlug()) {
  const resolvedNode = resolveNodeSlug(nodeSlug);
  validateMcqQuestion(question);
  const canonical = toCanonicalQuiz({ ...question, domainSlug: resolvedNode, source: 'custom' }, 'mcq');
  const payload = canonical ?? { ...question, nodeSlug: resolvedNode, source: 'custom' };
  const local = readLocalCustomQuestions().filter((item) => String(item.id) !== String(payload.id));
  writeLocalCustomQuestions([
    ...local,
    payload,
  ]);

  try {
    const saved = await request('/api/questions', { method: 'POST', body: payload });
    const synced = mergeById([
      ...readLocalCustomQuestions().filter((item) =>
        String(item.id) !== String(payload.id) && String(item.id) !== String(saved.id)
      ),
      { ...payload, ...saved, domainSlug: resolvedNode },
    ]);
    writeLocalCustomQuestions(synced);
  } catch (e) {
    console.error('Failed to save', e);
  }
}

export async function deleteCustomQuestion(id) {
  const next = readLocalCustomQuestions().filter((item) => String(item.id) !== String(id));
  writeLocalCustomQuestions(next);
  try {
    await request(`/api/questions/${id}`, { method: 'DELETE' });
  } catch (e) {
    console.error('Failed to delete', e);
  }
}

export async function getCustomFillBlankQuestions(nodeSlug = getActiveQuizNodeSlug()) {
  const resolvedNode = resolveNodeSlug(nodeSlug);

  // Auth-aware: when signed in, the server is source of truth (Phase 4C).
  if (isAuthEnabled() && isSignedIn()) {
    try {
      const remote = await request(`/api/fill-blank-questions?nodeSlug=${encodeURIComponent(resolvedNode)}&source=custom`);
      return remote.filter((item) => matchesNode(item, resolvedNode));
    } catch {
      return readLocalCustomFillBlankQuestions().filter((item) => matchesNode(item, resolvedNode));
    }
  }

  // Anonymous / local-first mode: merge localStorage + remote (existing behavior).
  const local = readLocalCustomFillBlankQuestions().filter((item) => matchesNode(item, resolvedNode));
  try {
    const remote = await request(`/api/fill-blank-questions?nodeSlug=${encodeURIComponent(resolvedNode)}&source=custom`);
    return mergeById([...local, ...remote]).filter((item) => matchesNode(item, resolvedNode));
  } catch (e) {
    console.error(e);
  }
  return local;
}

export async function getBuiltInFillBlankQuestions(nodeSlug = getActiveQuizNodeSlug()) {
  try {
    const questions = await request(`/api/fill-blank-questions?nodeSlug=${encodeURIComponent(resolveNodeSlug(nodeSlug))}&source=builtin`);
    // Server emits canonical quizzes (Phase 2) — no `type`/`isBuiltIn` sprinkling.
    return questions;
  } catch (e) {
    console.error(e);
    return [];
  }
}

// Fetch the canonical hierarchical market document for a domain. Used by the
// editor import path to validate a pasted batch against the current node
// (Phase 6.2/6.3 via validateQuizHierarchy). Returns null when the backend is
// unreachable so local-first saves keep working (hierarchy check is skipped).
export async function getQuizBankDocument(nodeSlug = getActiveQuizNodeSlug()) {
  const resolvedNode = resolveNodeSlug(nodeSlug);
  try {
    return await request(`/api/quiz-bank/${encodeURIComponent(resolvedNode)}`);
  } catch (e) {
    console.error(e);
    return null;
  }
}

export async function saveCustomFillBlankQuestion(question, nodeSlug = getActiveQuizNodeSlug()) {
  const resolvedNode = resolveNodeSlug(nodeSlug);
  validateFillBlankQuestion(question);
  const canonical = toCanonicalQuiz({ ...question, domainSlug: resolvedNode, source: 'custom' }, 'fill-blank');
  const payload = canonical ?? { ...question, nodeSlug: resolvedNode, source: 'custom' };
  const local = readLocalCustomFillBlankQuestions().filter((item) => String(item.id) !== String(payload.id));
  writeLocalCustomFillBlankQuestions([...local, payload]);

  try {
    const saved = await request('/api/fill-blank-questions', { method: 'POST', body: payload });
    const synced = mergeById([
      ...readLocalCustomFillBlankQuestions().filter((item) =>
        String(item.id) !== String(payload.id) && String(item.id) !== String(saved.id)
      ),
      { ...payload, ...saved, domainSlug: resolvedNode },
    ]);
    writeLocalCustomFillBlankQuestions(synced);
  } catch (e) {
    console.error('Failed to save fill-blank question', e);
  }
}

export async function deleteCustomFillBlankQuestion(id) {
  const next = readLocalCustomFillBlankQuestions().filter((item) => String(item.id) !== String(id));
  writeLocalCustomFillBlankQuestions(next);
  try {
    await request(`/api/fill-blank-questions/${id}`, { method: 'DELETE' });
  } catch (e) {
    console.error('Failed to delete fill-blank question', e);
  }
}
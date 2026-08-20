import { getActiveQuizNodeSlug, normalizeQuizNodeSlug } from '../lib/quizNodes.js';
import { validateMcqQuestion, validateFillBlankQuestion } from '../lib/questionValidation.js';
import { request } from './client/httpClient.js';

const CUSTOM_QUESTIONS_STORAGE_KEY = 'quiz_custom_questions_v1';
const CUSTOM_FILL_BLANK_STORAGE_KEY = 'quiz_custom_fill_blank_v1';

const isBrowser = () => typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

const readLocalCustomQuestions = () => {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_QUESTIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((question, index) => {
      try {
        validateMcqQuestion(question, index);
        return true;
      } catch (error) {
        console.warn('Skipping invalid custom MCQ question from storage:', error.message);
        return false;
      }
    });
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
    return parsed.filter((question, index) => {
      try {
        validateFillBlankQuestion(question, index);
        return true;
      } catch (error) {
        console.warn('Skipping invalid custom fill-blank question from storage:', error.message);
        return false;
      }
    });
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

const matchesDifficulty = (q, difficulty) => difficulty === 'all' || q.difficulty === difficulty;

export async function getCustomQuestions(nodeSlug = getActiveQuizNodeSlug()) {
  const resolvedNode = resolveNodeSlug(nodeSlug);
  const local = readLocalCustomQuestions().filter((item) => normalizeQuizNodeSlug(item.nodeSlug || item.node_slug || resolvedNode) === resolvedNode);
  try {
    const remote = await request(`/api/questions?nodeSlug=${encodeURIComponent(resolvedNode)}&source=custom`);
    return mergeById([...local, ...remote]).filter((item) => normalizeQuizNodeSlug(item.nodeSlug || item.node_slug || resolvedNode) === resolvedNode);
  } catch (e) {
    console.error(e);
  }
  return local;
}

export async function getBuiltInMcqQuestions(difficulty = 'all', nodeSlug = getActiveQuizNodeSlug()) {
  try {
    const questions = await request(`/api/questions?nodeSlug=${encodeURIComponent(resolveNodeSlug(nodeSlug))}&source=builtin`);
    return questions
      .filter((q) => matchesDifficulty(q, difficulty))
      .map((q) => ({ ...q, type: 'mcq', isBuiltIn: true }));
  } catch (e) {
    console.error(e);
    return [];
  }
}

export async function saveCustomQuestion(question, nodeSlug = getActiveQuizNodeSlug()) {
  const resolvedNode = resolveNodeSlug(nodeSlug);
  validateMcqQuestion(question);
  const payload = { ...question, nodeSlug: resolvedNode, source: 'custom' };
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
      { ...payload, ...saved, nodeSlug: resolvedNode },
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
  const local = readLocalCustomFillBlankQuestions().filter((item) => normalizeQuizNodeSlug(item.nodeSlug || item.node_slug || resolvedNode) === resolvedNode);
  try {
    const remote = await request(`/api/fill-blank-questions?nodeSlug=${encodeURIComponent(resolvedNode)}&source=custom`);
    return mergeById([...local, ...remote]).filter((item) => normalizeQuizNodeSlug(item.nodeSlug || item.node_slug || resolvedNode) === resolvedNode);
  } catch (e) {
    console.error(e);
  }
  return local;
}

export async function getBuiltInFillBlankQuestions(nodeSlug = getActiveQuizNodeSlug()) {
  try {
    const questions = await request(`/api/fill-blank-questions?nodeSlug=${encodeURIComponent(resolveNodeSlug(nodeSlug))}&source=builtin`);
    return questions.map((q) => ({ ...q, type: 'fill-blank', isBuiltIn: true }));
  } catch (e) {
    console.error(e);
    return [];
  }
}

export async function saveCustomFillBlankQuestion(question, nodeSlug = getActiveQuizNodeSlug()) {
  const resolvedNode = resolveNodeSlug(nodeSlug);
  validateFillBlankQuestion(question);
  const payload = { ...question, nodeSlug: resolvedNode, source: 'custom' };
  const local = readLocalCustomFillBlankQuestions().filter((item) => String(item.id) !== String(payload.id));
  writeLocalCustomFillBlankQuestions([...local, payload]);

  try {
    const saved = await request('/api/fill-blank-questions', { method: 'POST', body: payload });
    const synced = mergeById([
      ...readLocalCustomFillBlankQuestions().filter((item) =>
        String(item.id) !== String(payload.id) && String(item.id) !== String(saved.id)
      ),
      { ...payload, ...saved, nodeSlug: resolvedNode },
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
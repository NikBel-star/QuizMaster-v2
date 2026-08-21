import { getActiveQuizNodeSlug, normalizeQuizNodeSlug } from './quizNodes.js';
import { validateMcqQuestionBatch } from './questionValidation.js';
import { getCustomQuestions, getBuiltInMcqQuestions, getCustomFillBlankQuestions, getBuiltInFillBlankQuestions, saveCustomQuestion } from '../api/quiz.js';
import { getCategories } from '../api/categories.js';


const resolveNodeSlug = (nodeSlug) => normalizeQuizNodeSlug(nodeSlug || getActiveQuizNodeSlug());

const matchesDifficulty = (q, difficulty) => difficulty === 'all' || (q.level ?? q.difficulty) === difficulty;

const matchesCategory = (q, category) => category === 'all' || (q.categorySlug ?? q.category) === category;

const getAllowedCategorySet = async (nodeSlug) => {
  const categories = await getCategories(nodeSlug);
  return new Set(categories.map((category) => category.slug));
};

const isAllowedCategory = (question, allowedCategories) => {
  if (!question?.categorySlug && !question?.category) return false;
  return allowedCategories.has(question.categorySlug ?? question.category);
};

/**
 * Get a random pool of questions for a domain, filtered by level + category.
 * @param {string} level - Canonical level filter (formerly `difficulty`).
 * @param {number} count - Max questions to return.
 * @param {string} [categorySlug='all'] - Canonical category filter (formerly `category`).
 * @param {string} [domainSlug] - Canonical domain (formerly `nodeSlug`).
 * @deprecated Param names `difficulty`/`category`/`nodeSlug` still work positionally.
 */
export async function getQuestions(level, count, categorySlug = 'all', domainSlug = getActiveQuizNodeSlug()) {
  const resolvedNode = resolveNodeSlug(domainSlug);
  const allowedCategories = await getAllowedCategorySet(resolvedNode);
  const [customMcq, builtinMcq, customFillBlank, builtinFillBlank] = await Promise.all([
    getCustomQuestions(resolvedNode),
    getBuiltInMcqQuestions(level, resolvedNode),
    getCustomFillBlankQuestions(resolvedNode),
    getBuiltInFillBlankQuestions(resolvedNode),
  ]);

  const allQuestions = [
    ...customMcq.filter((q) => matchesDifficulty(q, level)),
    ...builtinMcq,
    ...customFillBlank.filter((q) => matchesDifficulty(q, level)),
    ...builtinFillBlank.filter((q) => matchesDifficulty(q, level)),
  ]
    .filter((q) => isAllowedCategory(q, allowedCategories))
    .filter((q) => matchesCategory(q, categorySlug));

  const shuffled = [...allQuestions].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

/**
 * Total pool size for a domain/level/category.
 * @param {string} level - Canonical level filter (formerly `difficulty`).
 * @param {string} [categorySlug='all'] - Canonical category filter (formerly `category`).
 * @param {string} [domainSlug] - Canonical domain (formerly `nodeSlug`).
 * @deprecated Param names `difficulty`/`category`/`nodeSlug` still work positionally.
 */
export async function getQuestionPoolCount(level, categorySlug = 'all', domainSlug = getActiveQuizNodeSlug()) {
  const questions = await getQuestions(level, Number.MAX_SAFE_INTEGER, categorySlug, domainSlug);
  return questions.length;
}

/**
 * Per-category pool counts for a domain/level (label selector right-slot).
 * @param {string} level - Canonical level filter (formerly `difficulty`).
 * @param {string} [domainSlug] - Canonical domain (formerly `nodeSlug`).
 * @deprecated Param names `difficulty`/`nodeSlug` still work positionally.
 */
export async function getCategoryQuestionCounts(level, domainSlug = getActiveQuizNodeSlug()) {
  const categories = await getCategories(domainSlug);
  const counts = Object.fromEntries(categories.map((category) => [category.slug, 0]));
  const questions = await getQuestions(level, Number.MAX_SAFE_INTEGER, 'all', domainSlug);

  questions.forEach((q) => {
    const slug = q.categorySlug ?? q.category;
    if (!slug) return;
    counts[slug] = (counts[slug] || 0) + 1;
  });

  return counts;
}

/**
 * Save a batch of canonical mcq questions (editor JSON import).
 * @param {object[]} questions - Canonical mcq quiz objects.
 * @param {string} [domainSlug] - Canonical domain (formerly `nodeSlug`).
 * @deprecated Param name `nodeSlug` still works positionally.
 */
export async function saveCustomQuestionsFromJSON(questions, domainSlug = getActiveQuizNodeSlug()) {
  validateMcqQuestionBatch(questions);
  for (const q of questions) {
    await saveCustomQuestion({ ...q, id: String(Date.now() + Math.random()) }, domainSlug);
  }
}


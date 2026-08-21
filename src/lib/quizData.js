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

const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);

// Fetch the 4 base pools (custom MCQ, builtin MCQ, custom FB, builtin FB).
async function fetchBasePools(resolvedNode) {
  return Promise.all([
    getCustomQuestions(resolvedNode),
    getBuiltInMcqQuestions('all', resolvedNode),
    getCustomFillBlankQuestions(resolvedNode),
    getBuiltInFillBlankQuestions(resolvedNode),
  ]);
}

// Apply source filter to fetched pools (Phase E5).
function applySourceFilter([customMcq, builtinMcq, customFb, builtinFb], source) {
  switch (source) {
    case 'free':
      // Builtin + admin-created free custom content
      return [
        customMcq.filter((q) => q.requiredTier === 'free'),
        builtinMcq,
        customFb.filter((q) => q.requiredTier === 'free'),
        builtinFb,
      ];
    case 'own':
      // Only user's own custom content (server scopes to userId)
      return [customMcq, [], customFb, []];
    case 'hybrid':
    default:
      // All pools (no filter)
      return [customMcq, builtinMcq, customFb, builtinFb];
  }
}

/**
 * Get a random pool of questions for a domain, filtered by level + category.
 * @param {string} level - Canonical level filter (formerly `difficulty`).
 * @param {number} count - Max questions to return.
 * @param {string} [categorySlug='all'] - Canonical category filter (formerly `category`).
 * @param {string} [domainSlug] - Canonical domain (formerly `nodeSlug`).
 * @param {string} [source='hybrid'] - Content source: 'free' | 'own' | 'hybrid'.
 * @deprecated Param names `difficulty`/`category`/`nodeSlug` still work positionally.
 */
export async function getQuestions(level, count, categorySlug = 'all', domainSlug = getActiveQuizNodeSlug(), source = 'hybrid') {
  const resolvedNode = resolveNodeSlug(domainSlug);
  const allowedCategories = await getAllowedCategorySet(resolvedNode);
  const basePools = await fetchBasePools(resolvedNode);
  const [customMcq, builtinMcq, customFillBlank, builtinFillBlank] = applySourceFilter(basePools, source);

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
 * Compose questions with 2/3 MCQ + 1/3 fill-blank ratio (Phase E5).
 * Count must be a multiple of 3. Graceful fallback when one pool is insufficient.
 * @param {string} level - Canonical level filter.
 * @param {number} count - Total questions (must be multiple of 3).
 * @param {string} [categorySlug='all'] - Canonical category filter.
 * @param {string} [domainSlug] - Canonical domain.
 * @param {string} [source='hybrid'] - Content source: 'free' | 'own' | 'hybrid'.
 */
export async function getQuestionsWithRatio(level, count, categorySlug = 'all', domainSlug = getActiveQuizNodeSlug(), source = 'hybrid') {
  // Snap to multiple of 3 (safety net for backward-compat callers)
  const safeCount = Math.max(3, Math.round(count / 3) * 3);
  const mcqTarget = (safeCount / 3) * 2;
  const fillBlankTarget = safeCount / 3;

  const resolvedNode = resolveNodeSlug(domainSlug);
  const allowedCategories = await getAllowedCategorySet(resolvedNode);
  const basePools = await fetchBasePools(resolvedNode);
  const [customMcq, builtinMcq, customFb, builtinFb] = applySourceFilter(basePools, source);

  // Filter by difficulty + category + allowed categories
  const mcqPool = [
    ...customMcq.filter((q) => matchesDifficulty(q, level)),
    ...builtinMcq,
  ]
    .filter((q) => isAllowedCategory(q, allowedCategories))
    .filter((q) => matchesCategory(q, categorySlug));

  const fbPool = [
    ...customFb.filter((q) => matchesDifficulty(q, level)),
    ...builtinFb.filter((q) => matchesDifficulty(q, level)),
  ]
    .filter((q) => isAllowedCategory(q, allowedCategories))
    .filter((q) => matchesCategory(q, categorySlug));

  // Compose with graceful fallback
  const mcqSelected = shuffle(mcqPool).slice(0, mcqTarget);
  const fbSelected = shuffle(fbPool).slice(0, fillBlankTarget);

  // Fallback: if MCQ was short, fill remaining slots from FB
  if (mcqSelected.length < mcqTarget) {
    const extraSlots = safeCount - mcqSelected.length;
    const extraFb = shuffle(fbPool).slice(fbSelected.length, fbSelected.length + extraSlots);
    return shuffle([...mcqSelected, ...fbSelected, ...extraFb]);
  }

  // Fallback: if FB was short, fill remaining slots from MCQ
  if (fbSelected.length < fillBlankTarget) {
    const extraSlots = safeCount - fbSelected.length;
    const extraMcq = shuffle(mcqPool).slice(mcqSelected.length, mcqSelected.length + extraSlots);
    return shuffle([...mcqSelected, ...fbSelected, ...extraMcq]);
  }

  return shuffle([...mcqSelected, ...fbSelected]);
}

/**
 * Total pool size for a domain/level/category.
 * @param {string} level - Canonical level filter (formerly `difficulty`).
 * @param {string} [categorySlug='all'] - Canonical category filter (formerly `category`).
 * @param {string} [domainSlug] - Canonical domain (formerly `nodeSlug`).
 * @param {string} [source='hybrid'] - Content source filter.
 * @deprecated Param names `difficulty`/`category`/`nodeSlug` still work positionally.
 */
export async function getQuestionPoolCount(level, categorySlug = 'all', domainSlug = getActiveQuizNodeSlug(), source = 'hybrid') {
  const questions = await getQuestions(level, Number.MAX_SAFE_INTEGER, categorySlug, domainSlug, source);
  return questions.length;
}

/**
 * Per-category pool counts for a domain/level (label selector right-slot).
 * @param {string} level - Canonical level filter (formerly `difficulty`).
 * @param {string} [domainSlug] - Canonical domain (formerly `nodeSlug`).
 * @param {string} [source='hybrid'] - Content source filter.
 * @deprecated Param names `difficulty`/`nodeSlug` still work positionally.
 */
export async function getCategoryQuestionCounts(level, domainSlug = getActiveQuizNodeSlug(), source = 'hybrid') {
  const categories = await getCategories(domainSlug);
  const counts = Object.fromEntries(categories.map((category) => [category.slug, 0]));
  const questions = await getQuestions(level, Number.MAX_SAFE_INTEGER, 'all', domainSlug, source);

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

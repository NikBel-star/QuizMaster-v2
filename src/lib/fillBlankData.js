import { getActiveQuizNodeSlug } from './quizNodes.js';
import { getCustomFillBlankQuestions, getBuiltInFillBlankQuestions } from '../api/quiz.js';

const matchesDifficulty = (q, difficulty) => difficulty === 'all' || (q.level ?? q.difficulty) === difficulty;

/**
 * Get a random pool of fill-blank questions for a domain, filtered by level.
 * @param {string} level - Canonical level filter (formerly `difficulty`).
 * @param {number} count - Max questions to return.
 * @param {string} [domainSlug] - Canonical domain (formerly `nodeSlug`).
 * @deprecated Param names `difficulty`/`nodeSlug` still work positionally.
 */
export async function getFillBlankQuestions(level, count, domainSlug = getActiveQuizNodeSlug()) {
  const [customQs, builtInQs] = await Promise.all([
    getCustomFillBlankQuestions(domainSlug),
    getBuiltInFillBlankQuestions(domainSlug),
  ]);

  const allQs = [
    ...customQs.filter((q) => matchesDifficulty(q, level)),
    ...builtInQs.filter((q) => matchesDifficulty(q, level)),
  ];

  const shuffled = [...allQs].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

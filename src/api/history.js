import { getActiveQuizNodeSlug, normalizeQuizNodeSlug } from '../lib/quizNodes.js';
import { request } from './client/httpClient.js';

const resolveNodeSlug = (nodeSlug) => normalizeQuizNodeSlug(nodeSlug || getActiveQuizNodeSlug());

export async function getQuizHistory() {
  try {
    return await request('/api/history');
  } catch (e) {
    console.error(e);
    return [];
  }
}

export async function saveQuizResult(result, nodeSlug = getActiveQuizNodeSlug()) {
  try {
    await request('/api/history', {
      method: 'POST',
      body: { ...result, nodeSlug: resolveNodeSlug(nodeSlug) },
    });
  } catch (e) {
    console.error('Failed to save result', e);
  }
}
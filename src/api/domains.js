import { request } from './client/httpClient.js';
import { domainToWire } from '../lib/schema.js';

// ── Domains API (Phase 4.5) ─────────────────────────────────────
// `/api/domains` is the source of truth for the domain list; the client caches
// canonical rows through `quizNodes` (localStorage). This module owns the fetch
// only — all `/api/*` calls live in `src/api` (AGENTS.md §6).

export async function getDomains() {
  try {
    const rows = await request('/api/domains');
    return Array.isArray(rows) ? rows.map(domainToWire) : [];
  } catch (e) {
    console.error('Failed to load domains', e);
    return [];
  }
}

export async function saveDomain(domain) {
  try {
    return await request('/api/domains', { method: 'POST', body: domain });
  } catch (e) {
    console.error('Failed to save domain', e);
    return null;
  }
}

export async function deleteDomain(slug) {
  try {
    return await request(`/api/domains/${encodeURIComponent(slug)}`, { method: 'DELETE' });
  } catch (e) {
    console.error('Failed to delete domain', e);
    return null;
  }
}
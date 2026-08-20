const STORAGE_KEY = 'quiz_nodes_v1';
const ACTIVE_KEY = 'quiz_active_node_v1';

import { getDomains } from '../api/domains.js';

export const DEFAULT_NODE = {
  slug: 'javascript',
  label: 'JavaScript',
  isDefault: true,
};

const normalizeSlug = (value) =>
  String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || DEFAULT_NODE.slug;

const normalizeLabel = (value, slug) => {
  const raw = String(value || '').trim();
  if (raw) return raw;
  if (slug === DEFAULT_NODE.slug) return DEFAULT_NODE.label;
  return slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
};

const isBrowser = () => typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

const readRawNodes = () => {
  if (!isBrowser()) return [DEFAULT_NODE];

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [DEFAULT_NODE];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [DEFAULT_NODE];

    const seen = new Set();
    const nodes = parsed
      .map((node) => {
        const slug = normalizeSlug(node?.slug);
        if (seen.has(slug)) return null;
        seen.add(slug);
        return {
          slug,
          label: normalizeLabel(node?.label, slug),
          isDefault: slug === DEFAULT_NODE.slug || !!node?.isDefault,
          createdAt: node?.createdAt || Date.now(),
        };
      })
      .filter(Boolean);

    return ensureDefaultNode(nodes);
  } catch {
    return [DEFAULT_NODE];
  }
};

const ensureDefaultNode = (nodes) => {
  const filtered = nodes.filter(Boolean);
  const hasDefault = filtered.some((node) => node.slug === DEFAULT_NODE.slug);
  if (hasDefault) return filtered;
  return [DEFAULT_NODE, ...filtered];
};

const persistNodes = (nodes) => {
  if (!isBrowser()) return nodes;
  const normalized = ensureDefaultNode(nodes).map((node) => ({
    ...node,
    slug: normalizeSlug(node.slug),
    label: normalizeLabel(node.label, node.slug),
    isDefault: node.slug === DEFAULT_NODE.slug || !!node.isDefault,
  }));
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
};

export function getQuizNodes() {
  return readRawNodes();
}

export function getQuizNode(slug) {
  const normalizedSlug = normalizeSlug(slug);
  return getQuizNodes().find((node) => node.slug === normalizedSlug) || null;
}

export function saveQuizNodes(nodes) {
  return persistNodes(nodes);
}

// Refresh the localStorage domain cache from `/api/domains` (async). The cache
// stays the synchronous source for the UI; server truth wins on the next
// refresh, and a fetch failure falls back to the current cache (Phase 5.4).
export async function refreshDomainsFromApi() {
  let domains = [];
  try {
    domains = await getDomains();
  } catch {
    domains = [];
  }
  if (!Array.isArray(domains) || domains.length === 0) return getQuizNodes();

  const next = ensureDefaultNode(
    domains.map((domain) => ({
      slug: normalizeSlug(domain?.slug),
      label: normalizeLabel(domain?.label, domain?.slug),
      isDefault: domain?.slug === DEFAULT_NODE.slug || Boolean(domain?.isDefault),
      createdAt: domain?.createdAt || Date.now(),
    }))
  );
  return persistNodes(next);
}

export function upsertQuizNode(input) {
  const current = getQuizNodes();
  const slug = normalizeSlug(input?.slug);
  const label = normalizeLabel(input?.label, slug);

  const next = current.filter((node) => node.slug !== slug);
  next.push({
    slug,
    label,
    isDefault: slug === DEFAULT_NODE.slug,
    createdAt: input?.createdAt || Date.now(),
  });

  return persistNodes(next);
}

export function deleteQuizNode(slug) {
  const normalizedSlug = normalizeSlug(slug);
  if (normalizedSlug === DEFAULT_NODE.slug) return getQuizNodes();

  const next = getQuizNodes().filter((node) => node.slug !== normalizedSlug);
  persistNodes(next);

  if (getActiveQuizNodeSlug() === normalizedSlug) {
    setActiveQuizNodeSlug(DEFAULT_NODE.slug);
  }

  return getQuizNodes();
}

export function getActiveQuizNodeSlug() {
  if (!isBrowser()) return DEFAULT_NODE.slug;

  const stored = normalizeSlug(window.localStorage.getItem(ACTIVE_KEY));
  const nodes = getQuizNodes();
  return nodes.some((node) => node.slug === stored) ? stored : DEFAULT_NODE.slug;
}

export function setActiveQuizNodeSlug(slug) {
  const normalizedSlug = normalizeSlug(slug);
  if (!isBrowser()) return normalizedSlug;

  const nodes = getQuizNodes();
  const finalSlug = nodes.some((node) => node.slug === normalizedSlug) ? normalizedSlug : DEFAULT_NODE.slug;
  window.localStorage.setItem(ACTIVE_KEY, finalSlug);
  return finalSlug;
}

export function ensureQuizNodeDefaults() {
  if (!isBrowser()) return [DEFAULT_NODE];
  const nodes = getQuizNodes();
  persistNodes(nodes);
  if (!window.localStorage.getItem(ACTIVE_KEY)) {
    window.localStorage.setItem(ACTIVE_KEY, DEFAULT_NODE.slug);
  }
  return getQuizNodes();
}

export function normalizeQuizNodeSlug(slug) {
  return normalizeSlug(slug);
}

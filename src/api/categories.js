import { getActiveQuizNodeSlug, normalizeQuizNodeSlug } from '../lib/quizNodes.js';
import { DEFAULT_CATEGORY_SEED, normalizeCategorySlug } from '../lib/quizCategories.js';
import { categoryToWire } from '../lib/schema.js';
import { request } from './client/httpClient.js';

const isBrowser = () => typeof window !== 'undefined';
const STORAGE_KEY = 'quiz_categories_v1';

const normalizeLabel = (value, slug) => {
  const raw = String(value || '').trim();
  if (raw) return raw;
  if (!slug) return '';
  return slug
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

// Canonical builtin category catalogue (local-first offline fallback).
const fallbackCategories = (nodeSlug) => {
  const slug = normalizeQuizNodeSlug(nodeSlug || getActiveQuizNodeSlug());
  if (slug !== 'javascript') return [];
  return DEFAULT_CATEGORY_SEED.map((item) => categoryToWire({
    slug: item.slug,
    label: item.label,
    node_slug: slug,
    source: 'builtin',
    user_id: '',
  }));
};

const readLocalCategories = () => {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Canonicalize stored rows (tolerates the pre-Phase-5 legacy shape).
    return parsed.map((item) => categoryToWire(item)).filter(Boolean);
  } catch {
    return [];
  }
};

const writeLocalCategories = (categories) => {
  if (!isBrowser()) return categories;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(categories));
  return categories;
};

// Legacy v1 stored `node_slug`; canonical rows carry `domainSlug`. Read both.
const domainOf = (item) => {
  const domain = item.domainSlug ?? item.nodeSlug ?? item.node_slug ?? 'javascript';
  return normalizeQuizNodeSlug(domain);
};

const ensureSeedCategories = (nodeSlug, categories) => {
  const resolvedNode = normalizeQuizNodeSlug(nodeSlug);
  const local = categories.filter((item) => domainOf(item) === resolvedNode);
  if (local.length > 0 || resolvedNode !== 'javascript') return categories;

  const seeded = DEFAULT_CATEGORY_SEED.map((item) => categoryToWire({
    slug: item.slug,
    label: item.label,
    node_slug: resolvedNode,
    source: 'builtin',
    user_id: '',
  }));

  const byKey = new Map(categories.map((item) => [`${domainOf(item)}:${item.slug}`, item]));
  seeded.forEach((item) => {
    byKey.set(`${domainOf(item)}:${item.slug}`, item);
  });
  return Array.from(byKey.values());
};

const mergeCategories = (categories) => {
  const byKey = new Map();
  for (const item of categories) {
    const key = `${domainOf(item)}:${item.slug}`;
    byKey.set(key, item);
  }
  return Array.from(byKey.values());
};

export async function getCategories(nodeSlug = getActiveQuizNodeSlug(), source = 'all') {
  const resolvedNode = normalizeQuizNodeSlug(nodeSlug);
  const local = readLocalCategories();
  const seeded = ensureSeedCategories(resolvedNode, local);
  const localFiltered = seeded.filter((item) => domainOf(item) === resolvedNode);

  if (source !== 'all') {
    const sourceFiltered = localFiltered.filter((item) => (item.source || 'custom') === source);
    if (sourceFiltered.length > 0) return sourceFiltered;
  } else if (localFiltered.length > 0) {
    return localFiltered;
  }

  if (!isBrowser()) {
    return fallbackCategories(resolvedNode);
  }

  try {
    const rows = await request(`/api/categories?domainSlug=${encodeURIComponent(resolvedNode)}&source=${source}`);
    if (Array.isArray(rows) && rows.length > 0) {
      const canonical = rows.map(categoryToWire);
      const merged = mergeCategories([...localFiltered, ...canonical]);
      writeLocalCategories(merged);
      return merged.filter((item) => domainOf(item) === resolvedNode);
    }
  } catch {
    // Ignore backend failures and fall back to local state.
  }

  return localFiltered.length > 0 ? localFiltered : fallbackCategories(resolvedNode);
}

export async function saveCategory(category, nodeSlug = getActiveQuizNodeSlug()) {
  const resolvedNode = normalizeQuizNodeSlug(nodeSlug);
  const payload = categoryToWire({
    slug: normalizeCategorySlug(category?.slug),
    label: normalizeLabel(category?.label, category?.slug),
    node_slug: resolvedNode,
    source: category?.source || 'custom',
    user_id: category?.userId || '',
  });
  const local = readLocalCategories().filter((item) => !(domainOf(item) === resolvedNode && item.slug === payload.slug));
  const next = mergeCategories([...local, payload]);

  writeLocalCategories(next);

  try {
    const saved = await request('/api/categories', {
      method: 'POST',
      body: { slug: payload.slug, label: payload.label, domainSlug: resolvedNode, source: payload.source },
    });
    const synced = mergeCategories([...readLocalCategories(), categoryToWire(saved)]);
    writeLocalCategories(synced);
    return categoryToWire(saved);
  } catch {
    // Local save already completed.
  }

  return payload;
}

export async function deleteCategory(slug, nodeSlug = getActiveQuizNodeSlug()) {
  const resolvedNode = normalizeQuizNodeSlug(nodeSlug);
  const normalizedSlug = normalizeCategorySlug(slug);
  const next = readLocalCategories().filter(
    (item) => !(domainOf(item) === resolvedNode && item.slug === normalizedSlug)
  );
  writeLocalCategories(next);

  try {
    return await request(`/api/categories/${encodeURIComponent(normalizedSlug)}?domainSlug=${encodeURIComponent(resolvedNode)}`, { method: 'DELETE' });
  } catch {
    // Local deletion already completed.
  }

  return { success: true };
}
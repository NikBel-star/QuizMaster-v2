import { getActiveQuizNodeSlug, normalizeQuizNodeSlug } from './quizNodes.js';

export const DEFAULT_CATEGORY_SEED = [
  { slug: 'variables', label: 'Variables' },
  { slug: 'functions', label: 'Functions' },
  { slug: 'loops', label: 'Loops' },
  { slug: 'arrays', label: 'Arrays' },
  { slug: 'objects', label: 'Objects' },
  { slug: 'promises', label: 'Promises' },
  { slug: 'events', label: 'Events' },
  { slug: 'dom', label: 'DOM' },
  { slug: 'closures', label: 'Closures' },
  { slug: 'general', label: 'General' },
];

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

const fallbackCategories = (nodeSlug) => {
  const slug = normalizeQuizNodeSlug(nodeSlug || getActiveQuizNodeSlug());
  if (slug !== 'javascript') return [];
  return DEFAULT_CATEGORY_SEED.map((item) => ({
    slug: item.slug,
    label: item.label,
    node_slug: slug,
    source: 'builtin',
    isBuiltIn: true,
  }));
};

const readLocalCategories = () => {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeLocalCategories = (categories) => {
  if (!isBrowser()) return categories;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(categories));
  return categories;
};

const ensureSeedCategories = (nodeSlug, categories) => {
  const resolvedNode = normalizeQuizNodeSlug(nodeSlug);
  const local = categories.filter((item) => item.node_slug === resolvedNode);
  const hasAny = local.length > 0;
  if (hasAny || resolvedNode !== 'javascript') return categories;

  const seeded = DEFAULT_CATEGORY_SEED.map((item) => ({
    slug: item.slug,
    label: item.label,
    node_slug: resolvedNode,
    source: 'builtin',
    isBuiltIn: true,
  }));

  const byKey = new Map(categories.map((item) => [`${item.node_slug}:${item.slug}`, item]));
  seeded.forEach((item) => {
    byKey.set(`${item.node_slug}:${item.slug}`, item);
  });
  return Array.from(byKey.values());
};

const mergeCategories = (categories) => {
  const byKey = new Map();
  for (const item of categories) {
    const key = `${item.node_slug}:${item.slug}`;
    byKey.set(key, item);
  }
  return Array.from(byKey.values());
};

export function normalizeCategorySlug(slug) {
  return String(slug || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function getCategories(nodeSlug = getActiveQuizNodeSlug(), source = 'all') {
  const resolvedNode = normalizeQuizNodeSlug(nodeSlug);
  const local = readLocalCategories();
  const seeded = ensureSeedCategories(resolvedNode, local);
  const localFiltered = seeded.filter((item) => item.node_slug === resolvedNode);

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
    const res = await fetch(`/api/categories?nodeSlug=${encodeURIComponent(resolvedNode)}&source=${source}`);
    if (!res.ok) {
      return localFiltered.length > 0 ? localFiltered : fallbackCategories(resolvedNode);
    }
    const rows = await res.json();
    if (Array.isArray(rows) && rows.length > 0) {
      const merged = mergeCategories([...localFiltered, ...rows]);
      writeLocalCategories(merged);
      return merged.filter((item) => item.node_slug === resolvedNode);
    }
  } catch {
    // Ignore backend failures and fall back to local state.
  }

  return localFiltered.length > 0 ? localFiltered : fallbackCategories(resolvedNode);
}

export async function saveCategory(category, nodeSlug = getActiveQuizNodeSlug()) {
  const resolvedNode = normalizeQuizNodeSlug(nodeSlug);
  const payload = {
    slug: normalizeCategorySlug(category?.slug),
    label: normalizeLabel(category?.label, category?.slug),
    nodeSlug: resolvedNode,
    source: category?.source || 'custom',
  };
  const local = readLocalCategories().filter((item) => !(item.node_slug === resolvedNode && item.slug === payload.slug));
  const next = mergeCategories([
    ...local,
    {
      slug: payload.slug,
      label: payload.label,
      node_slug: resolvedNode,
      source: payload.source,
      isBuiltIn: payload.source === 'builtin',
    },
  ]);

  writeLocalCategories(next);

  try {
    const res = await fetch('/api/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const saved = await res.json();
      const synced = mergeCategories([
        ...readLocalCategories(),
        {
          slug: saved.slug,
          label: saved.label,
          node_slug: saved.node_slug || resolvedNode,
          source: saved.source || payload.source,
          isBuiltIn: saved.source === 'builtin',
        },
      ]);
      writeLocalCategories(synced);
      return saved;
    }
  } catch {
    // Local save already completed.
  }

  return payload;
}

export async function deleteCategory(slug, nodeSlug = getActiveQuizNodeSlug()) {
  const resolvedNode = normalizeQuizNodeSlug(nodeSlug);
  const normalizedSlug = normalizeCategorySlug(slug);
  const next = readLocalCategories().filter(
    (item) => !(item.node_slug === resolvedNode && item.slug === normalizedSlug)
  );
  writeLocalCategories(next);

  try {
    const res = await fetch(`/api/categories/${encodeURIComponent(normalizedSlug)}?nodeSlug=${encodeURIComponent(resolvedNode)}`, {
      method: 'DELETE',
    });

    if (res.ok) return res.json();
  } catch {
    // Local deletion already completed.
  }

  return { success: true };
}

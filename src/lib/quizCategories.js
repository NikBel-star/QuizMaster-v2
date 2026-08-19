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

export function normalizeCategorySlug(slug) {
  return String(slug || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
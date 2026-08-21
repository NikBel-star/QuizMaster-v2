import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVELS,
  QUIZ_TYPES,
  TIERS,
  SYSTEM_USER_ID,
  isBuiltIn,
  normalizeSlug,
  normalizeQuizToWire,
  normalizeMcqToWire,
  normalizeFillBlankToWire,
  parseQuizFromWire,
  quizToDb,
  categoryToWire,
  categoryToDb,
  domainToWire,
  domainToDb,
  buildQuizBankDocument,
  flattenQuizBankDocument,
} from './schema.js';

const mcqWire = {
  id: 'uuid-1',
  type: 'mcq',
  domainSlug: 'javascript',
  level: 'beginner',
  categorySlug: 'variables',
  source: 'custom',
  isBuiltIn: false,
  userId: 'user_123',
  requiredTier: 'trial',
  question: { en: 'Q?', ka: 'ქ?', ru: 'В?' },
  options: { en: ['a', 'b'], ka: ['ა', 'ბ'], ru: ['а', 'б'] },
  correctIndex: 0,
  explanation: { en: 'E', ka: 'ა', ru: 'Э' },
};

const fbWire = {
  id: 'uuid-2',
  type: 'fill-blank',
  domainSlug: 'javascript',
  level: 'advanced',
  categorySlug: 'promises',
  source: 'builtin',
  isBuiltIn: true,
  userId: SYSTEM_USER_ID,
  requiredTier: 'free',
  codeSnippet: 'const p = fetch(url);',
  instruction: { en: 'fill', ka: 'შეავსე', ru: 'заполни' },
  template: 'await {{0}};',
  answers: ['p'],
  wordBank: ['p', 'q', 'fetch'],
  explanation: { en: 'E2', ka: 'ა2', ru: 'Э2' },
};

test('LEVELS / QUIZ_TYPES / TIERS / SYSTEM_USER_ID exposed', () => {
  assert.deepEqual(LEVELS, ['beginner', 'intermediate', 'advanced']);
  assert.deepEqual(QUIZ_TYPES, ['mcq', 'fill-blank']);
  assert.deepEqual(TIERS, ['free', 'trial', 'pro']);
  assert.equal(SYSTEM_USER_ID, '');
});

test('isBuiltIn and normalizeSlug', () => {
  assert.equal(isBuiltIn('builtin'), true);
  assert.equal(isBuiltIn('custom'), false);
  assert.equal(normalizeSlug(' My  Domain '), 'my-domain');
  assert.equal(normalizeSlug('!!!--'), '');
  assert.equal(normalizeSlug('', 'javascript'), 'javascript');
});

test('mcq round-trip: canonical -> db -> canonical is idempotent', () => {
  const db = quizToDb(mcqWire);
  assert.equal(db.kind, 'mcq');
  const row = Object.fromEntries(db.columns.map((col, i) => [col, db.values[i]]));
  const back = normalizeMcqToWire(row);
  assert.deepEqual(back, mcqWire);
});

test('fill-blank round-trip: canonical -> db -> canonical is idempotent', () => {
  const db = quizToDb(fbWire);
  assert.equal(db.kind, 'fill_blank');
  const row = Object.fromEntries(db.columns.map((col, i) => [col, db.values[i]]));
  const back = normalizeFillBlankToWire(row);
  assert.deepEqual({ ...back, codeSnippet: row.codeSnippet || '' }, fbWire);
});

test('requiredTier round-trip: canonical -> db -> canonical is idempotent', () => {
  // MCQ with requiredTier='trial'
  const mcqDb = quizToDb(mcqWire);
  const mcqRow = Object.fromEntries(mcqDb.columns.map((col, i) => [col, mcqDb.values[i]]));
  const mcqBack = normalizeMcqToWire(mcqRow);
  assert.equal(mcqBack.requiredTier, 'trial');

  // Fill-blank with requiredTier='free'
  const fbDb = quizToDb(fbWire);
  const fbRow = Object.fromEntries(fbDb.columns.map((col, i) => [col, fbDb.values[i]]));
  const fbBack = normalizeFillBlankToWire(fbRow);
  assert.equal(fbBack.requiredTier, 'free');
});

test('requiredTier defaults to free when missing', () => {
  const input = { id: 'x', type: 'mcq', domainSlug: 'javascript', level: 'beginner', categorySlug: 'variables', source: 'custom' };
  const wire = normalizeMcqToWire(input);
  assert.equal(wire.requiredTier, 'free');
});

test('requiredTier rejects invalid enum values', () => {
  const input = { id: 'x', type: 'mcq', domainSlug: 'javascript', level: 'beginner', categorySlug: 'variables', source: 'custom', requiredTier: 'invalid' };
  const wire = normalizeMcqToWire(input);
  assert.equal(wire.requiredTier, 'free'); // falls back to default
});

test('legacy local input (nodeSlug/difficulty/category/user_id) -> canonical', () => {
  const legacy = {
    id: 'legacy-1',
    difficulty: 'intermediate',
    category: 'closures',
    nodeSlug: 'javascript',
    source: 'custom',
    user_id: 'user_456',
    question: { en: 'Q', ka: 'ქ', ru: 'В' },
    options: { en: ['a', 'b'], ka: ['ა', 'ბ'], ru: ['а', 'б'] },
    correctIndex: 1,
    explanation: { en: 'E', ka: 'ა', ru: 'Э' },
  };
  const wire = normalizeMcqToWire(legacy);
  assert.equal(wire.level, 'intermediate');
  assert.equal(wire.categorySlug, 'closures');
  assert.equal(wire.domainSlug, 'javascript');
  assert.equal(wire.userId, 'user_456');
  assert.equal(wire.isBuiltIn, false);
  assert.equal(wire.type, 'mcq');
});

test('DB snake_case input (node_slug/difficulty/user_id) -> canonical', () => {
  const dbRow = {
    id: 'builtin-mcq-beginner-0',
    category: 'variables',
    question: JSON.stringify({ en: 'Q', ka: 'ქ', ru: 'В' }),
    options: JSON.stringify({ en: ['a', 'b'], ka: ['ა', 'ბ'], ru: ['а', 'б'] }),
    correctIndex: 0,
    explanation: JSON.stringify({ en: 'E', ka: 'ა', ru: 'Э' }),
    difficulty: 'beginner',
    node_slug: 'javascript',
    source: 'builtin',
    user_id: '',
  };
  const wire = normalizeMcqToWire(dbRow);
  assert.equal(wire.domainSlug, 'javascript');
  assert.equal(wire.level, 'beginner');
  assert.equal(wire.categorySlug, 'variables');
  assert.equal(wire.isBuiltIn, true);
  assert.equal(wire.userId, '');
  assert.deepEqual(wire.question, { en: 'Q', ka: 'ქ', ru: 'В' });
});

test('type inference from template/answers -> fill-blank', () => {
  const inferred = normalizeQuizToWire({
    id: 'x',
    template: '{{0}};',
    answers: ['a'],
    wordBank: ['a', 'b'],
    difficulty: 'beginner',
    category: 'general',
    node_slug: 'javascript',
  });
  assert.equal(inferred.type, 'fill-blank');
});

test('parseQuizFromWire rejects bad enum / missing ancestors', () => {
  assert.throws(() => parseQuizFromWire({ type: 'essay' }), /Quiz type must be one of/);
  assert.throws(() => parseQuizFromWire({ type: 'mcq', level: 'expert' }), /Quiz level must be one of/);
  assert.throws(
    () => parseQuizFromWire({ type: 'mcq', level: 'beginner', categorySlug: 'variables' }),
    /domainSlug is required/
  );
  assert.throws(
    () => parseQuizFromWire({ type: 'mcq', level: 'beginner', domainSlug: 'javascript' }),
    /categorySlug is required/
  );
});

test('parseQuizFromWire accepts canonical input', () => {
  const parsed = parseQuizFromWire(mcqWire);
  assert.deepEqual(parsed, mcqWire);
});

test('category round-trip and legacy mapping', () => {
  const wire = categoryToWire({ slug: 'dom', label: 'DOM', node_slug: 'javascript', source: 'builtin', user_id: '' });
  assert.deepEqual(wire, {
    slug: 'dom',
    label: 'DOM',
    domainSlug: 'javascript',
    source: 'builtin',
    isBuiltIn: true,
    userId: '',
  });
  const db = categoryToDb({ slug: 'dom', label: 'DOM', domainSlug: 'javascript', source: 'builtin', userId: '' });
  assert.equal(db.node_slug, undefined); // not part of categoryToDb (uses snake_case only in caller)
  assert.equal(db.slug, 'dom');
  assert.equal(db.domainSlug, 'javascript');
});

test('domain round-trip', () => {
  const wire = domainToWire({ slug: 'javascript', label: 'JavaScript', is_default: 1, source: 'builtin', user_id: '', created_at: '2026-01-01T00:00:00Z' });
  assert.equal(wire.slug, 'javascript');
  assert.equal(wire.label, 'JavaScript');
  assert.equal(wire.isDefault, true);
  assert.equal(wire.source, 'builtin');
  assert.equal(wire.isBuiltIn, true);
  assert.equal(wire.userId, '');
  assert.equal(wire.createdAt, '2026-01-01T00:00:00Z');

  const db = domainToDb({ slug: 'python', label: 'Python', isDefault: true, source: 'custom', userId: 'user_1' });
  assert.equal(db.slug, 'python');
  assert.equal(db.label, 'Python');
  assert.equal(db.isDefault, true);
  assert.equal(db.source, 'custom');
  assert.equal(db.userId, 'user_1');
  assert.ok(db.createdAt);
});

test('buildQuizBankDocument / flattenQuizBankDocument are inverse', () => {
  const level1 = [
    { ...mcqWire, id: 'a1', level: 'beginner' },
    { ...mcqWire, id: 'a2', level: 'beginner', categorySlug: 'arrays' },
  ];
  const level2 = [{ ...fbWire, id: 'b1', level: 'advanced' }];

  const categories = [
    { slug: 'variables', label: 'Variables', domainSlug: 'javascript', source: 'builtin', isBuiltIn: true, userId: '' },
    { slug: 'arrays', label: 'Arrays', domainSlug: 'javascript', source: 'builtin', isBuiltIn: true, userId: '' },
    { slug: 'promises', label: 'Promises', domainSlug: 'javascript', source: 'builtin', isBuiltIn: true, userId: '' },
    { slug: 'unused', label: 'Unused', domainSlug: 'javascript', source: 'builtin', isBuiltIn: true, userId: '' },
  ];

  const domain = { slug: 'javascript', label: 'JavaScript', isDefault: true, source: 'builtin', userId: '' };

  const doc = buildQuizBankDocument({
    domain,
    categories,
    quizzes: [...level1, ...level2],
  });

  // levels is a filter axis: beginner has 2 categories, advanced has 1, intermediate absent
  assert.ok(doc.levels.beginner.categories.variables);
  assert.ok(doc.levels.beginner.categories.arrays);
  assert.ok(doc.levels.advanced.categories.promises);
  assert.equal(doc.levels.intermediate, undefined);
  // zero-quiz categories stay in the flat catalog
  assert.equal(doc.categories.length, 4);

  const flat = flattenQuizBankDocument(doc);
  assert.equal(flat.quizzes.length, 3);
  assert.equal(flat.quizzes.map((q) => q.id).sort().join(','), 'a1,a2,b1');
  assert.equal(flat.domain.slug, 'javascript');
  assert.equal(flat.categories.length, 4);

  // rebuild from flatten should equal original doc (bijective)
  const doc2 = buildQuizBankDocument({
    domain: flat.domain,
    categories: flat.categories,
    quizzes: flat.quizzes,
  });
  assert.deepEqual(doc2, doc);
});
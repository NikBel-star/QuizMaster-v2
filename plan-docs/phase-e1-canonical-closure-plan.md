---
type: execution
status: completed
date: 2026-08-21
depends_on: [phase-04.5-json-consistency-plan]
tags: [canonical, consistency, history, url-params, dead-code, validation, cleanup, phase-e1]
---

# Phase E1 — Full Canonical Closure (გამონაკლისების გარეშე)

> **Goal**: close the two remaining intentional gaps (History, URL-params) and
> clean up dead code / validation asymmetry, so the canonical quiz contract
> (`quiz → categorySlug → level → domainSlug`) applies **everywhere, without
> exception**.

## Context

Phase 4.5 (`803232f` → `8e9a06a`) established the canonical quiz JSON contract
via `src/lib/schema.js` and wired it through server + client. The consistency
audit (2026-08-21) confirmed full coverage **except** two intentional gaps:

1. **`GET /api/history`** returns raw `SELECT *` with legacy column names
   (`difficulty`, `category`, `node_slug`); `src/pages/History.jsx` reads them
   directly.
2. **URL params** (`/quiz`, `/results`) use legacy names (`difficulty`,
   `category`, `node`) instead of canonical (`level`, `categorySlug`,
   `domainSlug`).

Additionally, the audit found:
- ~1430 lines of **dead legacy-shaped code** (`defaultQuestions` + `fillBlankQuestions`)
  used only for server seed, not at runtime.
- **Validation asymmetry**: `validateFillBlankQuestion` lacks `allowedCategories`
  parameter (MCQ has it).
- **Duplicate function**: `normalizeNodeSlug` in server.js duplicates `normalizeSlug`
  from schema.js (already imported).
- **Cosmetic**: `JsonEditor.jsx:189` placeholder uses legacy `"category"` key.

## Prior Decisions Consulted

- Local-first fail-safe preserved (AGENTS.md §4) — writes hit localStorage first,
  401/fetch failure expected in anonymous mode.
- History is user-scoped (`quiz_history.user_id`); quiz contract applies to quiz
  entities, but history **metadata** (which records quiz sessions) should also use
  canonical field names for consistency.
- URL params keep backward-compat aliases — old links/bookmarks still work.
- `defaultQuestions`/`fillBlankQuestions` are **seed-only** — server reads them
  once at startup to populate SQLite; client never imports them at runtime.
  `CATEGORIES` (quizData.js:1182) follows the same pattern.
- `normalizeSlug` from schema.js is already imported in server.js (line 20);
  `normalizeNodeSlug` (server.js:120-126) is functionally identical.

---

## Unit E1.1 — History Canonical Shape

**Goal**: `GET /api/history` returns canonical field names; History.jsx reads them;
quiz result POST sends canonical names; DB stays unchanged.

### DB Strategy

The `quiz_history` table keeps its existing snake_case columns (`difficulty`,
`category`, `node_slug`). No migration. A new `historyToWire()` function in
`schema.js` translates on output, and the POST handler normalizes on input — the
same pattern as quizzes/categories/domains.

### Changes

- [x] **E1.1.1** `src/lib/schema.js` — add `export function historyToWire(row)`:
  ```js
  export function historyToWire(row) {
    return {
      id: String(row.id ?? ''),
      score: Number(row.score ?? 0),
      correct: Number(row.correct ?? 0),
      total: Number(row.total ?? 0),
      date: String(row.date ?? ''),
      level: pick(row, 'level', 'difficulty') || 'beginner',
      categorySlug: normalizeSlug(pick(row, 'categorySlug', 'category'), 'general'),
      domainSlug: normalizeSlug(pick(row, 'domainSlug', 'nodeSlug', 'node_slug'), 'javascript'),
    };
  }
  ```
  Follows the same `pick()` pattern as `normalizeQuizToWire`. Drops `user_id`
  (server-side only, never sent to client). Drops `node_slug`/`difficulty`/
  `category` from output.

- [x] **E1.1.2** `src/lib/schema.js` — add `export function historyToDb(result)`:
  ```js
  export function historyToDb(result) {
    return {
      difficulty: pick(result, 'level', 'difficulty') || 'beginner',
      category: pick(result, 'categorySlug', 'category') || 'general',
      node_slug: normalizeSlug(pick(result, 'domainSlug', 'nodeSlug', 'node_slug'), 'javascript'),
    };
  }
  ```
  Translates canonical input to DB column names for INSERT.

- [x] **E1.1.3** `server.js` — import `historyToWire`, `historyToDb` from schema.js.

- [x] **E1.1.4** `server.js` `GET /api/history` (line 749-757):
  Replace `res.json(history)` with `res.json(history.map(historyToWire))`.

- [x] **E1.1.5** `server.js` `POST /api/history` (line 759-782):
  Replace manual field extraction with `historyToDb()`:
  ```js
  const dbFields = historyToDb({ ...h, nodeSlug: h.nodeSlug || h.node_slug });
  // INSERT using dbFields.difficulty, dbFields.category, dbFields.node_slug
  ```
  Keep `h.id`, `h.score`, `h.correct`, `h.total`, `h.date` as-is (non-hierarchy
  fields). Keep `userId` from auth.

- [x] **E1.1.6** `src/api/history.js` — no changes needed. `getQuizHistory()` already
  returns raw API response (which will now be canonical). `saveQuizResult()` sends
  `{ ...result, nodeSlug }` — the server normalizes via `historyToDb`.

- [x] **E1.1.7** `src/pages/History.jsx` — update field references:
  | Line | Current | New |
  |------|---------|-----|
  | 58 | `item.difficulty` | `item.level` |
  | 59 | `item.node_slug` | `item.domainSlug` |
  | 61 | `item.node_slug` | `item.domainSlug` |
  | 64 | `item.category` | `item.categorySlug` |
  | 66 | `item.category` | `item.categorySlug` |

  Update `getDiffLabel` helper (line 19-23) to accept `level` param name.

- [x] **E1.1.8** `src/pages/Quiz.jsx` (line 93-101) — send canonical fields in
  history result:
  ```js
  const result = {
    level: difficulty,
    categorySlug: category,
    total: questions.length,
    correct,
    score: Math.round((correct / questions.length) * 100),
    lang,
    nodeSlug,
  };
  ```
  The `historyToDb` on the server will translate back to DB columns. Keep
  `nodeSlug` in the result for `saveQuizResult` to pass as the second arg.

- [x] **E1.1.9** `src/pages/FillBlankQuiz.jsx` (line 78-86) — same:
  ```js
  const result = {
    level: difficulty,
    total: questions.length,
    correct,
    score: Math.round((correct / questions.length) * 100),
    lang,
    mode: 'fill-blank',
    nodeSlug,
  };
  ```

**Verification**: `pnpm build && pnpm lint && pnpm test`; start server, POST a
history row via authenticated curl, GET history back — confirm `level`,
`categorySlug`, `domainSlug` in response, no `difficulty`/`category`/`node_slug`.

**Blast radius**: `server.js` (2 routes), `src/lib/schema.js` (2 new exports),
`src/pages/History.jsx` (5 field refs), `src/pages/Quiz.jsx` (2 fields),
`src/pages/FillBlankQuiz.jsx` (2 fields). `src/api/history.js` unchanged.

---

## Unit E1.2 — URL Params Canonical Alias

**Goal**: `/quiz` and `/results` accept both legacy (`difficulty`/`category`/`node`)
and canonical (`level`/`categorySlug`/`domainSlug`) query params. Canonical is
primary; legacy is fallback. Home emits canonical names.

### Changes

- [x] **E1.2.1** `src/pages/Quiz.jsx` (lines 18-23) — read both:
  ```js
  const difficulty = urlParams.get('level') || urlParams.get('difficulty') || 'beginner';
  const category = urlParams.get('categorySlug') || urlParams.get('category') || 'all';
  const [nodeSlug] = useState(() => setActiveQuizNodeSlug(
    urlParams.get('domainSlug') || urlParams.get('node') || getActiveQuizNodeSlug()));
  ```
  `count` and `timer` stay unchanged (no canonical rename needed).

- [x] **E1.2.2** `src/pages/Quiz.jsx` (line 103) — navigate with canonical names:
  ```js
  navigate(`/results?correct=${correct}&total=${questions.length}&level=${difficulty}&domainSlug=${encodeURIComponent(nodeSlug)}`);
  ```

- [x] **E1.2.3** `src/pages/Results.jsx` (lines 11-15) — read both:
  ```js
  const difficulty = urlParams.get('level') || urlParams.get('difficulty') || 'beginner';
  const nodeSlug = urlParams.get('domainSlug') || urlParams.get('node') || 'javascript';
  ```

- [x] **E1.2.4** `src/pages/Results.jsx` (line 76) — navigate with canonical:
  ```js
  navigate(`/quiz?level=${difficulty}&count=${total}&timer=30&domainSlug=${encodeURIComponent(nodeSlug)}`)
  ```

- [x] **E1.2.5** `src/pages/FillBlankQuiz.jsx` (lines 16-20) — read both:
  ```js
  const difficulty = urlParams.get('level') || urlParams.get('difficulty') || 'beginner';
  const [nodeSlug] = useState(() => setActiveQuizNodeSlug(
    urlParams.get('domainSlug') || urlParams.get('node') || getActiveQuizNodeSlug()));
  ```

- [x] **E1.2.6** `src/pages/FillBlankQuiz.jsx` (line 88) — navigate with canonical:
  ```js
  navigate(`/results?correct=${correct}&total=${questions.length}&level=${difficulty}&domainSlug=${encodeURIComponent(nodeSlug)}`);
  ```

- [x] **E1.2.7** `src/pages/Home.jsx` (lines 114-122) — emit canonical names:
  ```js
  const params = new URLSearchParams({
    level: difficulty,
    categorySlug: category,
    count: numQuestions,
    timer,
    external: allowExternal,
    domainSlug: resolvedNode,
  });
  navigate(`/quiz?${params.toString()}`);
  ```

**Verification**: `pnpm build && pnpm lint`; manually test: navigate Home → Quiz →
Results → restart — confirm all URLs use `level`/`categorySlug`/`domainSlug`.
Then test backward compat: open `/quiz?difficulty=beginner&category=all&node=javascript`
in browser — confirm it still works.

**Blast radius**: `src/pages/Quiz.jsx`, `src/pages/Results.jsx`,
`src/pages/FillBlankQuiz.jsx`, `src/pages/Home.jsx` — URL param read/write only.
`quizData.js` / `fillBlankData.js` helper signatures unchanged (positional params).

---

## Unit E1.3 — `verify:shape` History Extension

**Goal**: `pnpm verify:shape` also validates that history responses use canonical
field names.

### Changes

- [x] **E1.3.1** `scripts/verify-shape.mjs` — add history validation block:
  - Fetch `GET /api/history` with auth token (new optional env var `AUTH_TOKEN`).
  - If `AUTH_TOKEN` is set, validate that every history item has `level`,
    `categorySlug`, `domainSlug` fields and does NOT have `difficulty`,
    `category`, `node_slug`.
  - If `AUTH_TOKEN` is not set, skip history check with a warning message.
  - This keeps the script usable in both authenticated and anonymous CI modes.

- [x] **E1.3.2** `package.json` — no change needed (`verify:shape` script already
  exists).

**Verification**: Start server with auth, run `AUTH_TOKEN=<token> pnpm verify:shape`
— confirm history fields validated. Run without token — confirm warning, no failure.

**Blast radius**: `scripts/verify-shape.mjs` only.

---

## Unit E1.4 — Dead Code Cleanup

**Goal**: Remove ~1430 lines of legacy-shaped seed data that are never used at
runtime. Server seed logic stays; data moves to a minimal seed-only structure.

### Dependency Analysis (from audit)

| Object | Defined in | Imported by | Runtime use |
|--------|-----------|-------------|-------------|
| `defaultQuestions` | `quizData.js:6-1089` | `server.js:9,173` | **Seed-only** — read once at startup, written to SQLite |
| `fillBlankQuestions` | `fillBlankData.js:4-353` | `server.js:10,200` | **Seed-only** — same pattern |
| `CATEGORIES` | `quizData.js:1182` | `server.js:9,239` | **Seed-only** — same pattern |

**Client has zero runtime dependency on any of these.** The `getQuestions()` and
`getFillBlankQuestions()` functions fetch from API endpoints only.

### Strategy

The seed data is still needed for first-run DB population. Two options:

**Option A (recommended)**: Move seed data to `server.js` inline or a
`server/seed-data.js` file. Delete from `quizData.js`/`fillBlankData.js`. This
completely decouples client code from legacy-shaped data.

**Option B**: Convert seed data to canonical shape in place. This adds ~1430 lines
of canonical-shaped data that's still only used at seed time — adds noise without
clear benefit.

**Decision: Option A.** Create `server/seed-data.js` with the three exported
objects. Server imports from there. Client files (`quizData.js`, `fillBlankData.js`)
drop the dead exports.

### Changes

- [x] **E1.4.1** Create `server/seed-data.js`:
  ```js
  // Seed data for first-run DB population. Legacy shape — normalized by
  // schema.js quizToDb/categoryToDb at seed time. Not used at runtime.
  export const defaultQuestions = { beginner: [...], intermediate: [...], advanced: [...] };
  export const fillBlankQuestions = { beginner: [...], intermediate: [...], advanced: [...] };
  export const CATEGORIES = [...];
  ```
  Move the data objects from `quizData.js` and `fillBlankData.js` here.

- [x] **E1.4.2** `server.js` — update imports:
  ```js
  // Before:
  import { defaultQuestions, CATEGORIES } from './src/lib/quizData.js';
  import { fillBlankQuestions } from './src/lib/fillBlankData.js';
  // After:
  import { defaultQuestions, CATEGORIES, fillBlankQuestions } from './server/seed-data.js';
  ```

- [x] **E1.4.3** `src/lib/quizData.js` — delete `defaultQuestions` (lines 6-1089)
  and `CATEGORIES` (line 1182+). Keep all functions (`getQuestions`,
  `getCategoryQuestionCounts`, etc.).

- [x] **E1.4.4** `src/lib/fillBlankData.js` — delete `fillBlankQuestions`
  (lines 4-353). Keep `getFillBlankQuestions` function and `matchesDifficulty`.

- [x] **E1.4.5** Verify no other imports break: search for any other reference
  to `defaultQuestions`, `fillBlankQuestions`, `CATEGORIES` outside `server.js`.

**Verification**: `pnpm build && pnpm lint && pnpm test`; start fresh DB server —
confirm seed data still populates correctly (`curl /api/questions | length` same
as before).

**Blast radius**: `server.js` (import path change), `src/lib/quizData.js`
(delete ~1085 lines), `src/lib/fillBlankData.js` (delete ~350 lines),
new `server/seed-data.js` (~1435 lines).

---

## Unit E1.5 — `validateFillBlankQuestion` Asymmetry

**Goal**: Fill-blank batch validation accepts `allowedCategories` parameter,
symmetric with MCQ.

### Changes

- [x] **E1.5.1** `src/lib/questionValidation.js` `validateFillBlankQuestion`
  (line 212):
  ```js
  // Before:
  export function validateFillBlankQuestion(question, index = 0) {
  // After:
  export function validateFillBlankQuestion(question, index = 0, allowedCategories = null) {
  ```
  And on line 218:
  ```js
  // Before:
  validateCategoryAndDifficulty(question, path);
  // After:
  validateCategoryAndDifficulty(question, path, allowedCategories);
  ```

- [x] **E1.5.2** `src/lib/questionValidation.js` `validateFillBlankQuestionBatch`
  (line 227):
  ```js
  // Before:
  export function validateFillBlankQuestionBatch(questions) {
  // After:
  export function validateFillBlankQuestionBatch(questions, allowedCategorySlugs = null) {
  ```
  And inside the function body:
  ```js
  const allowedSet = allowedCategorySlugs ? new Set(allowedCategorySlugs) : null;
  // ... in the forEach:
  validateFillBlankQuestion(question, index, allowedSet);
  ```

- [x] **E1.5.3** `src/components/editor/FillBlankJsonEditor.jsx` (line 127):
  ```js
  // Before:
  validateFillBlankQuestionBatch(canonical);
  // After:
  const allowedSlugs = categories.map((c) => c.slug);
  validateFillBlankQuestionBatch(canonical, allowedSlugs);
  ```
  (`categories` state is already loaded on line 33.)

**Verification**: `pnpm build && pnpm lint && pnpm test`; paste a fill-blank
question with unknown `categorySlug` into the editor — confirm it's rejected.
Paste a valid one — confirm it passes.

**Blast radius**: `src/lib/questionValidation.js` (2 functions, additive params),
`src/components/editor/FillBlankJsonEditor.jsx` (1 call site).

---

## Unit E1.6 — Minor Cleanup

**Goal**: Remove duplicate function and fix cosmetic placeholder.

### Changes

- [x] **E1.6.1** `server.js` — replace `normalizeNodeSlug` with `normalizeSlug`
  (already imported from schema.js line 20). Delete the local `normalizeNodeSlug`
  function (lines 120-126). Update all call sites:
  - Line 137: `normalizeCategorySlug` → use `normalizeSlug` directly
  - Lines 480, 530, 563, 573, 622, 662, 722, 774: replace `normalizeNodeSlug(...)`
    with `normalizeSlug(...)`

- [x] **E1.6.2** `src/components/editor/JsonEditor.jsx` (line 189):
  ```js
  // Before:
  placeholder='[ { "category": "variables", ... } ]'
  // After:
  placeholder='[ { "categorySlug": "variables", ... } ]'
  ```

**Verification**: `pnpm build && pnpm lint && pnpm test`; server smoke — all
existing routes still work.

**Blast radius**: `server.js` (function deletion + 9 call-site renames),
`JsonEditor.jsx` (1 string).

---

## Verification Plan (post-all-units)

```bash
# Full build + lint + test
pnpm build && pnpm lint && pnpm test

# Typecheck (config sanity)
pnpm typecheck

# Shape parity (market ⇄ local)
DB_PATH=/tmp/qm-e1.sqlite PORT=3950 node server.js &
pnpm verify:shape  # with AUTH_TOKEN if testing history
```

### DB Smoke — History

```bash
# Start fresh DB
DB_PATH=/tmp/qm-e1.sqlite PORT=3950 node server.js &

# POST history (auth required)
TOKEN=<clerk-session-token>
curl -s -X POST http://127.0.0.1:3950/api/history \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"id":"h-1","score":85,"correct":8,"total":10,"difficulty":"beginner","category":"variables","nodeSlug":"javascript"}'

# GET history — confirm canonical fields
curl -s http://127.0.0.1:3950/api/history \
  -H "Authorization: Bearer $TOKEN" \
  | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{const a=JSON.parse(d);a.forEach(h=>{['level','categorySlug','domainSlug'].forEach(k=>{if(!(k in h))throw new Error('missing '+k)});['difficulty','category','node_slug'].forEach(k=>{if(k in h)throw new Error('legacy leak '+k)});console.log('OK')})"
```

### Backward Compat — URL Params

```bash
# Old-style URL should still work
# Open: http://localhost:5173/quiz?difficulty=beginner&category=all&node=javascript
# Confirm: quiz loads correctly

# New-style URL should work
# Open: http://localhost:5173/quiz?level=beginner&categorySlug=all&domainSlug=javascript
# Confirm: quiz loads correctly
```

### Dead Code Verification

```bash
# Confirm seed data still populates
curl -s 'http://127.0.0.1:3950/api/questions?source=builtin' | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{const a=JSON.parse(d);console.log('builtin count',a.length);if(a.length<50)throw new Error('seed data missing')})"

# Confirm no client imports of dead objects
grep -r "defaultQuestions\|fillBlankQuestions" src/ --include="*.js" --include="*.jsx" | grep -v "node_modules"  # should return nothing
```

---

## Risks / Tradeoffs

1. **History backward compat**: Existing history rows in DB have `difficulty`/
   `category`/`node_slug` column values. `historyToWire` handles this via `pick()`
   (accepts both legacy and canonical input). No data migration needed.
2. **URL backward compat**: Old bookmarked URLs with `difficulty`/`category`/`node`
   still work via fallback chain. New URLs use canonical names. No redirect needed.
3. **Seed data move**: `server/seed-data.js` is a new file outside `src/`. It's
   server-only (never bundled by Vite). The ~1435 lines of seed data are isolated
   from client code.
4. **`FillBlankQuiz.jsx` orphan**: This page is not routed in `App.jsx`. The
   validation fix (E1.5) still benefits it if it's ever routed, and the fix is
   backward-compatible (default `null` param). Leave as-is per audit recommendation.
5. **`normalizeNodeSlug` removal**: `normalizeSlug` from schema.js has identical
   logic (confirmed: lowercase, non-alnum→`-`, trim dashes, default `'javascript'`).
   Server.js already imports `normalizeSlug`. The rename is safe.

## Open Items (tracked, not blocking)

- `FillBlankQuiz.jsx` orphan (not routed) — leave for backlog cleanup.
- History `lang`/`mode` fields — sent by client but silently dropped by POST
  handler. Could be stored in future; not in scope here.
- DB column rename (`difficulty`→`level`, `category`→`categorySlug`,
  `node_slug`→`domainSlug`) — future additive migration, not in scope.

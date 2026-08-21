---
type: execution
status: completed
date: 2026-08-20
validated_by: plan-docs
depends_on: [phase-04-stripe-billing-plan]
tags: [json, schema, normalization, data-model, hierarchy, domain, ownership, local-first, phase-4.5]
---

# Phase 4.5 — Canonical Quiz JSON + Hierarchy + Ownership Consistency

> **COMPLETED (2026-08-20):** all six units implemented, verified, and committed
> (units 1–5 in `803232f…855bc0a`, unit 6 last). The canonical contract below is
> now the repo convention (see AGENTS.md §4 "Canonical quiz JSON contract").

Goal: make quiz JSON **structurally identical whether served by the backend
("market") or stored/handled locally (localStorage, anonymous mode)** — forever.
Every quiz object carries its **full ancestor chain inline** (self-describing):
`domainSlug` → `level` → `categorySlug` → quiz. A single shared
normalization/serialization module is the one schema authority used by BOTH the
server (`server.js`) and the client (`src/api/*` + editors), so the "local vs
market JSON differ" bug class is closed permanently.

## Context

Today the hierarchy is implicit: every DB row has `node_slug`, `difficulty`, and
`category` as unrelated columns; there is NO hierarchical document. Local rows
(`quiz_custom_questions_v1`, `quiz_custom_fill_blank_v1`) lack `type` and
`isBuiltIn` (sprinkled ad-hoc client-side at `src/lib/quizData.js:1117-1120`,
`src/api/quiz.js:93-94,150`, `src/pages/Editor.jsx:53-54`), and entities mix
snake_case (`node_slug` from the server) with camelCase (`nodeSlug` sent by the
client) — see `src/api/quiz.js:79,82` filtering on `item.nodeSlug || item.node_slug`.
`mergeById` (`src/api/quiz.js:64-71`) merges without normalizing. That is the
root cause of "local JSON ≠ market JSON". Phase 4A (committed `9fca4f3`) added
`user_id` ownership + entitlements, but not shape consistency.

This plan locks the contract below and implements it in 6 independently
verifiable units. It does NOT modify app behavior for guests/local-first mode.

## Prior Decisions Consulted

- Local-first fail-safe must be preserved (AGENTS.md §4) — writes hit
  localStorage first, then sync best-effort; a 401/fetch failure is expected in
  anonymous mode and never surfaced as a hard error.
- Guest → Trial → Pro business model, `hasAccess`/`requireAccessOr403`/`
  provisionTrialIfNeeded` single seam, builtin = public/immutable,
  `source='builtin'` rows always visible (source: AGENTS.md §0 + plan phase-04,
  confidence: 100%, verified live in server.js:75-102).
- `@/` alias resolves in Vite only — code reachable from `server.js` uses
  relative `.js` imports (AGENTS.md §4/§6; precedent `server.js:9-10`).
- `src/lib` = data + pure helpers (eslint/jsconfig-excluded); `src/api` = the
  fetch layer (AGENTS.md §4).
- legacy rows `user_id=''` stay invisible on custom-scoped queries — no backfill
  (phase-04 plan Unit 4A §4; audit §14-Q1).
- `pnpm typecheck` is a config sanity pass only (`checkJs:false`) — real
  verification is build/lint/smoke (AGENTS.md §3/§6).

## Affected Packages

- `quizmaster-v2` (single package, repo root `/Users/belnik/Projects/QuizMaster/QuizMaster-V2`)
  — files: `server.js`, `src/lib/{schema.js, quizData.js, fillBlankData.js, quizNodes.js, questionValidation.js}`,
  `src/api/{quiz.js, categories.js, history.js}`, `src/components/editor/{JsonEditor,FillBlankJsonEditor}.jsx`,
  `src/pages/{Home,Quiz,Results,Editor}.jsx`, `scripts/verify-shape.mjs`, `AGENTS.md`.

## Dependency Plans

- `plan-docs/phase-04-stripe-billing-plan.md` — status: **draft, but Unit 4A is
  executed** (commit `9fca4f3`, verified live: `user_id` columns
  `server.js:330-332`, `subscriptions` table `317-328`, entitlements `75-102`).
  This plan depends ONLY on those live 4A seams. Units 4B/4C/4D (Stripe routes,
  client paywall, cleanup) are NOT required here and remain pending in that plan.

---

# The Contract (what "never return to this problem" means)

1. **One canonical wire/local shape** for quizzes, categories, domains — defined
   in the schema table below. Both the backend response and the localStorage
   snapshot are produced by the SAME pure module `src/lib/schema.js`.
2. **Every quiz self-describes its ancestors**: `domainSlug`, `level`,
   `categorySlug` are required fields on every quiz object. No external join or
   `node_slug` filtering knowledge is needed to place it in the hierarchy.
3. **`type` is required** (`"mcq" | "fill-blank"`) — the discriminated union is
   formalized, never inferred later.
4. **`isBuiltIn` is always present** on the wire/local shape (derived from
   `source==='builtin'`); UI code never sprinkles it.
5. **DB stays normalized** (no `quizzes` table with content_json). SQLite
   columns stay snake_case; camelCase is the canonical wire form. All mapping
   lives in `schema.js` (see §Schema↔DB mapping).
6. **System content user id = `''`** (decided, see §Ownership policy). User
   content = Clerk `userId` on all three ancestor levels.
7. **Legacy shapes are inputs, never outputs.** Old localStorage rows with
   `difficulty`/`category`/`nodeSlug` and old `node_slug` rows are accepted by
   normalization and converted; everything emitted is canonical.
8. **Per-content `required_tier` is explicitly deferred** (flagged below, not
   built).

## Canonical Flat Quiz (single source of truth)

**Base/shared + variant fields.** `type` discriminates; a quiz carries base +
the fields of its variant. Column "W→D" = wire→DB mapping used by `quizToDb`.

| Field | Type | Required | Source / notes | W→D (DB col) |
|---|---|---|---|---|
| `id` | string | yes | UUID / stable string; server replaces legacy numeric timestamps (`server.js:168-171`) | `id` |
| `type` | `"mcq"` \| `"fill-blank"` | yes | discriminated union discriminator | derived (row has `template`/`answers` → fill-blank) |
| `domainSlug` | string | yes | slug of the domain (was `node_slug`/`nodeSlug`). Recommended value `javascript`. | `node_slug` |
| `level` | `beginner`\|`intermediate`\|`advanced` | yes | ancestor level (was `difficulty`). Enum in `LEVELS`. | `difficulty` |
| `categorySlug` | string | yes | ancestor category (was `category`) | `category` |
| `source` | `"builtin"`\|`"custom"` | yes | persisted marker (system vs user content) — `DEFAULT 'custom'` | `source` |
| `isBuiltIn` | boolean | yes | DERIVED = `source === 'builtin'`; never stored, always emitted | — |
| `userId` | string | yes | system content = `''`; user content = Clerk `userId` | `user_id` |

**mcq variant adds:**

| Field | Type | Required | Notes | W→D |
|---|---|---|---|---|
| `question` | `{en,ka,ru}` | yes | localized | JSON.stringify |
| `options` | `{en:[],ka:[],ru:[]}` | yes | same length across langs, ≥2 | JSON.stringify |
| `correctIndex` | integer | yes | 0 ≤ idx < options.length | `correctIndex` |
| `explanation` | `{en,ka,ru}` | yes | localized | JSON.stringify |

**fill-blank variant adds:**

| Field | Type | Required | Notes | W→D |
|---|---|---|---|---|
| `instruction` | `{en,ka,ru}` | yes | localized | JSON.stringify |
| `template` | string | yes | `{{0}}…{{n}}` placeholders = answers | `template` |
| `answers` | string[] | yes | non-empty | JSON.stringify |
| `wordBank` | string[] | yes | includes every answer | JSON.stringify |
| `explanation` | `{en,ka,ru}` | yes | localized | JSON.stringify |
| `codeSnippet` | string | no | if absent, emit `''` (canonical output always present) | `codeSnippet` |

Localization contract preserved exactly as `questionValidation.js:12-24`:
`question`, `options`, `explanation`, `instruction` are mandatory `{en,ka,ru}`;
`template`/`answers`/`wordBank`/`codeSnippet` are not localized
(confirmed against `src/lib/fillBlankData.js` seed rows).

**Canonical example (mcq):**

```json
{
  "id": "builtin-mcq-beginner-0",
  "type": "mcq",
  "domainSlug": "javascript",
  "level": "beginner",
  "categorySlug": "variables",
  "source": "builtin",
  "isBuiltIn": true,
  "userId": "",
  "question": { "en": "…", "ka": "…", "ru": "…" },
  "options": { "en": ["…", "…"], "ka": ["…", "…"], "ru": ["…", "…"] },
  "correctIndex": 0,
  "explanation": { "en": "…", "ka": "…", "ru": "…" }
}
```

**Canonical example (fill-blank)** adds `codeSnippet` and long tails, same base
ancestor block.

## Canonical Category + Domain (flat)

| Category wire | Type | Notes | W→D |
|---|---|---|---|
| `slug` | string | PK part | `slug` |
| `label` | string | single-string, NOT localized (UI keys localized separately) | `label` |
| `domainSlug` | string | was `node_slug` | `node_slug` |
| `source` | `"builtin"`\|`"custom"` | | `source` |
| `isBuiltIn` | boolean | derived | — |
| `userId` | string | `''` = system / builtin / legacy | `user_id` |

| Domain wire | Type | Notes | W→D |
|---|---|---|---|
| `slug` | string | PK | `slug` |
| `label` | string | single-string | `label` |
| `isDefault` | boolean | derived from `is_default`; `javascript` is default | `is_default` |
| `source` | string | | `source` |
| `userId` | string | `''` allowed for the default domain | `user_id` |
| `createdAt` | string | ISO | `created_at` |

## Hierarchical document (market view) + flat list

Two deliverables, one maps to the other:

- **Flat list** (what `/api/questions`, `/api/fill-blank-questions` and the
  localStorage keys emit): an array of flat quiz objects, each fully
  self-describing.
- **Hierarchical document** (`GET /api/quiz-bank/:domainSlug`, see Phase 4);
  domain → level → category → quizzes. Locked shape (matches the locked ancestor
  chain and the Home-page selection order Node → Difficulty → Category → count):

```json
{
  "domain": { "slug": "javascript", "label": "JavaScript", "isDefault": true, "source": "builtin", "userId": "" },
  "categories": [ { "slug": "variables", "label": "Variables", "domainSlug": "javascript", "source": "builtin", "isBuiltIn": true, "userId": "" }, "…" ],
  "levels": {
    "beginner": {
      "categories": {
        "variables": { "category": { "…category wire…" }, "quizzes": [ { "…flat quiz…" }, "…" ] }
      }
    },
    "intermediate": { "categories": { "…" } },
    "advanced":   { "categories": { "…" } }
  }
}
```

- `levels` is a **filter axis**: a category spanning all difficulties appears
  under each level that has ≥1 quiz in it (semantic decision F.1 below). Empty
  (level, category) pairs are not emitted; every category is listed in the flat
  `doc.categories` catalog (may carry 0 quizzes, matching the Home UI which shows
  zero-count categories for selection).
- `flattenQuizBankDocument(doc)` ⇄ `buildQuizBankDocument({domain, categories,
  quizzes})` are the two bijective transforms, both in `schema.js`.

## Schema ↔ DB mapping (locked)

| Concept | Wire/local (camelCase) | SQLite column | Direction handled by |
|---|---|---|---|
| domain | `domainSlug` | `node_slug` | `normalizeQuizToWire` / `quizToDb` |
| level | `level` | `difficulty` | same |
| category | `categorySlug` | `category` | same |
| owner | `userId` | `user_id` | same |
| marker | `source` | `source` | same |
| numeric score | `correctIndex` | `correctIndex` | same |

**Rule:** the DB is never migrated to rename columns for this phase (additive-only
migration). `difficulty`, `category`, `node_slug`, `user_id` column names are
permanent; the wire/local shape uses `level`, `categorySlug`, `domainSlug`,
`userId`. Only `schema.js` translates. This keeps the existing dev DB working.

---

## Phase 1 — `src/lib/schema.js` (the single authority)

**Goal**: one pure ESM module implementing the contract: canonicalize legacy/Db
input to wire shape, parse/validate wire quizzes, map wire→DB column objects,
build/flatten the hierarchy document. Zero browser/Node deps, zero `@/` imports
(must be relative-importable from `server.js`).

**Verification**: `node -e "import('./src/lib/schema.js').then(m=>console.log(Object.keys(m).sort().join('\n')))"` prints the full API; `pnpm build && pnpm lint`.

- [x] 1.1 Create `src/lib/schema.js` with:
  - `export const LEVELS = ['beginner','intermediate','advanced']`
  - `export const QUIZ_TYPES = ['mcq','fill-blank']`
  - `export const SYSTEM_USER_ID = ''`
  - `export function normalizeSlug(value, fallback = '')` — single slug
        normalizer (copy of `normalizeNodeSlug` logic in `server.js:108-114`;
        lowercase, non-alnum→`-`, trim dashes).
  - `export function isBuiltIn(source) { return source === 'builtin'; }`
  - `export function normalizeQuizToWire(input, kind)` — accepts a raw DB row
        OR a legacy/local object (`node_slug`/`nodeSlug`, `difficulty`, `category`,
        `user_id`/`userId`); returns the canonical flat quiz. `kind` forced by the
        two thin wrappers `normalizeMcqToWire` / `normalizeFillBlankToWire`;
        otherwise inferred from `input.type` or presence of `template`/`answers`.
        Always emits: `id, type, domainSlug, level, categorySlug, source,
        isBuiltIn, userId` + variant fields (mcq: `question/options/correctIndex/
        explanation`; fill-blank: `instruction/template/answers/wordBank/
        explanation/codeSnippet`). Defaults: `source='custom'`,
        `isBuiltIn=isBuiltIn(source)`, missing `codeSnippet` → `''`.
  - `export function parseQuizFromWire(input)` — strict canonicalizer for POST
        bodies / editor JSON: runs the same mapping, validates enums
        (`level ∈ LEVELS`, `type ∈ QUIZ_TYPES`), throws `Error` on unknown/missing
        ancestors. Returns the canonical object (no `@/`, no deps).
  - `export function quizToDb(quiz)` — returns
        `{ kind: 'mcq'|'fill_blank', columns: [...], values: [...] }` ready for
        `INSERT OR REPLACE INTO custom_questions (…)` (mcq) /
        `fill_blank_questions (…)`. `columns` for mcq exactly:
        `[id, category, question, options, correctIndex, explanation, difficulty,
        node_slug, source, user_id]` (values JSON.stringify localized objects);
        fill-blank adds `codeSnippet, instruction, template, answers, wordBank,
        explanation` in the same order as `server.js:607-609`.
  - `export function categoryToWire(row)`, `categoryToDb(cat)`,
        `domainToWire(row)`, `domainToDb(domain)`.
  - `export function buildQuizBankDocument({ domain, categories, quizzes })` and
        `export function flattenQuizBankDocument(doc)` per the locked hierarchy
        shape above.
- [x] 1.2 Add `src/lib/schema.test.js` (Node built-in runner, no new deps) covering: mcq+fb round-trips (`normalizeQuizToWire(quizToDb↺)` idempotent), legacy input (`difficulty`/`nodeSlug`/`user_id`) → canonical output, `buildQuizBankDocument`/`flattenQuizBankDocument` inverse, enum rejection.
- [x] 1.3 Add `"test": "node --test src/lib/schema.test.js"` to `package.json` scripts (additive; no other script changes).
- [x] 1.4 Run `pnpm build && pnpm lint && pnpm test`.

**Unit 1 complete (2026-08-20):** `pnpm test` 12/12 pass; `pnpm build` ✓; `pnpm lint` ✓; API surface import-verified (`LEVELS QUIZ_TYPES SOURCES SYSTEM_USER_ID buildQuizBankDocument categoryToDb categoryToWire domainToDb domainToWire flattenQuizBankDocument isBuiltIn normalizeFillBlankToWire normalizeMcqToWire normalizeQuizToWire normalizeSlug parseQuizFromWire quizToDb`).

**Rollback 1**: `git revert` of the single commit; no other unit depends on the
schema module until Phase 2 begins wiring it.

---

## Phase 2 — Server emits the canonical wire shape

**Goal**: `server.js` GET handlers return canonical quizzes/categories; POST
handlers parse canonical bodies through `schema.js`. Byte-identical shape out the
door for market payloads.

**Verification**: `pnpm build && pnpm lint`; then with
`DB_PATH=/tmp/qm-45.sqlite PORT=3945 node server.js`:
- `curl -s 'http://127.0.0.1:3945/api/questions?source=builtin'` — every item has
  `type`, `domainSlug`, `level`, `categorySlug`, `isBuiltIn`, `userId`.
- `curl -s -o /dev/null -w '%{http_code}' -X POST http://127.0.0.1:3945/api/questions -H 'Content-Type: application/json' -d '{}'` → `401`.

- [x] 2.1 `server.js:9` — add relative import of the schema module
        (`import { normalizeMcqToWire, normalizeFillBlankToWire, parseQuizFromWire, quizToDb, categoryToWire } from './src/lib/schema.js'`).
- [x] 2.2 Replace `parseMcqRow` (`server.js:124-135`) body with
        `return normalizeMcqToWire(row);` and `parseFillBlankRow` (`137-149`) with
        `return normalizeFillBlankToWire(row);`. Delete the ad-hoc `type`/
        `isBuiltIn`/`node_slug` sprinkling.
- [x] 2.3 `GET /api/categories` (`344-394`): map rows via `categoryToWire`; drop
        the inline `{...row, isBuiltIn}` block (`383-390`).
- [x] 2.4 `POST /api/questions` (`489-528`): after the existing `requireAuthOrReject`/
        `requireAccessOr403` guard and builtin/cross-user id protection, replace
        the manual insert (`507-523`) with:
        `const canon = parseQuizFromWire({ ...q, type: 'mcq' }); const { columns, values } = quizToDb({ ...canon, id, nodeSlug: normalizeNodeSlug, source });` →
        `INSERT OR REPLACE INTO custom_questions (${columns.join(',')}) VALUES (${columns.map(()=>'?').join(',')})` with the values.
- [x] 2.5 `POST /api/fill-blank-questions` (`588-629`) — same replacement using
        `quizToDb(canon).kind === 'fill_blank'`; keep the existing raw-boolean
        fallbacks (`server.js:611-613`) dead — normalize handles them.
- [x] 2.6 `POST /api/categories` (`396-428`): normalize `layout` via
        `categoryToDb`; keep the builtin-immutable + cross-user 409 guards
        (`410-416`) exactly as-is.
- [x] 2.7 Accept `domainSlug` as a 3rd query-param alias wherever `nodeSlug`/
        `node_slug` is read in GET routes (`server.js:346`, `445`, `544`):
        `req.query.domainSlug || req.query.nodeSlug || req.query.node_slug`.

**Unit 2 complete (2026-08-20):** `server.js` now emits/consumes canonical shapes
for all three ancestor levels. `pnpm test` 12/12 pass; `pnpm build` ✓; `pnpm lint`
✓; `pnpm typecheck` ✓. DB smoke (`DB_PATH=/tmp/qm-45.sqlite PORT=3945`): builtin
GET on `/api/questions` (55) + `/api/fill-blank-questions` (19) — every row has
`type/domainSlug/level/categorySlug/isBuiltIn/userId`, no `user_id` leak;
anonymous POST on all mutation routes → 401; `/api/categories?source=builtin&domainSlug=javascript` → canonical `{slug,label,domainSlug,source,isBuiltIn,userId}`.
`domainSlug` accepted as query alias everywhere `nodeSlug` was read. POST handlers
parse via `parseQuizFromWire({ ...q, type: 'mcq'|'fill-blank' })` + `quizToDb`
(route-fixed type — the current client omits `type`; client canonicalization
lands in Phase 5, so Phase 2 route typing keeps editors working).

**Rollback 2**: one commit; revert restores prior inline parse behavior. The
client still tolerates `node_slug` (Phase 5 later removes the mix), so market+local
are not yet byte-identical — that's by design until Phase 5.

---

## Phase 3 — `domains` table + full ownership chain

**Goal**: domains become a first-class server entity with the same ownership
policy as questions/categories ("ownership consistent for all three ancestor
levels"); localStorage nodes demote to cache in Phase 5. Default
`javascript` domain seeded as builtin.

**Verification**: after each step, `pnpm build && pnpm lint`; DB smoke over:
- `DB_PATH=/tmp/qm-46.sqlite PORT=3946 node server.js`
- `curl -s http://127.0.0.1:3946/api/domains` → default `javascript` row, `isBuiltIn: true, userId: ''`.
- `curl -s -o /dev/null -w '%{http_code}' -X POST http://127.0.0.1:3946/api/domains -H 'Content-Type: application/json' -d '{"slug":"python"}'` → `401` (anonymous).
- `curl -s -o /dev/null -w '%{http_code}' -X DELETE http://127.0.0.1:3946/api/domains/javascript` → `401`.

- [x] 3.1 In `initializeDB()` (`server.js:264-342`) add:

```sql
CREATE TABLE IF NOT EXISTS domains (
  slug TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  user_id TEXT DEFAULT '',
  source TEXT DEFAULT 'builtin',
  created_at TEXT
);
```

- [x] 3.2 Add `seedBuiltInDomain()` called from `initializeDB()` (before
        `seedBuiltInCategories`): `INSERT OR IGNORE INTO domains (slug, label, is_default, user_id, source, created_at) VALUES ('javascript','JavaScript',1,'','builtin', <now ISO>)`.
- [x] 3.3 New route `GET /api/domains` (public): returns all rows mapped via
        `domainToWire(row)`, ordered by `is_default DESC, label ASC`. Public GET
        per AGENTS route-protection rule.
- [x] 3.4 New `POST /api/domains` (`requireAuthOrReject` → `requireAccessOr403`):
        slug = `normalizeSlug(body.slug)`, `is_default=0` always for user domains,
        guard mirroring categories (`server.js:410-416`): reject 409 if
        `existingDomain.source==='builtin'`, 409 if owned by another user,
        else `INSERT OR REPLACE INTO domains (…, user_id, created_at)`.
- [x] 3.5 New `DELETE /api/domains/:slug` (`requireAuthOrReject` →
        `requireAccessOr403`): `DELETE FROM domains WHERE slug=? AND user_id=?`;
        builtin default `javascript` cannot be deleted (early 409 when
        `source='builtin'`).
- [x] 3.6 Ownership-policy note: custom rows on all three ancestor levels get
        `user_id = requireAccessOr403(...)` (already true for questions/
        categories/fill-blank — verified `server.js:491,591,398`). The `domains`
        table closes the chain. **Per-content `required_tier` is NOT added**
        (deferred, chunk F.5).

**Unit 3 complete (2026-08-20):** `domains` table seeded with builtin
`javascript` default; `/api/domains` GET/POST/DELETE routes live with the same
ownership policy as categories (builtin immutable + cross-user 409).
`domainToWire` gained `isBuiltIn` (plan verification requirement). `pnpm test`
12/12 pass; `pnpm build` ✓; `pnpm lint` ✓. DB smoke (`DB_PATH=/tmp/qm-46.sqlite
PORT=3946`): guest `GET /api/domains` → `{slug:'javascript', label:'JavaScript',
isDefault:true, source:'builtin', isBuiltIn:true, userId:'', createdAt}`;
anonymous POST + DELETE → 401; builtin quiz GETs unaffected.

**Rollback 3**: one commit. Revert removes `domains` table routes + seed; client
`quizNodes.js` still works localStorage-only (fallback in Phase 5 keeps keys).

---

## Phase 4 — Hierarchical market endpoint

**Goal**: `GET /api/quiz-bank/:domainSlug` returns the canonical hierarchical
document; used as the "market" source and to prove market⇄local parity.

Decision (justification in chunk F): a single read-only aggregate
`/api/quiz-bank/:domainSlug`, NOT `/api/domain/:slug`. Rationale: `/api/domain/…`
implies a future full domain-management surface (post-MVP);
`/api/quiz-bank` is unambiguously the read surface for the hierarchy and has the
smallest blast radius (one new route, zero changes to existing GET routes).

**Verification**: `curl -s 'http://127.0.0.1:3945/api/quiz-bank/javascript?source=builtin' | node -e "…assert doc.domain.slug==='javascript', every quiz has type/domainSlug/level/categorySlug, sum of leaf quizzes === flat GET length…"`. Full parity: `node scripts/verify-shape.mjs http://127.0.0.1:3945 javascript`.

- [x] 4.1 New route `GET /api/quiz-bank/:domainSlug` in `server.js`: normalize
        slug; 404 if domain not found in `domains`; load categories + both quiz
        tables for the node under the existing access policy (guest → builtin
        only; auth+access → + own rows — same WHERE logic as `443-487`)
        and build `buildQuizBankDocument({ domain: domainToWire, categories,
        quizzes: [...normalizeMcqToWire(rows), ...normalizeFillBlankToWire(rows)] })`.
        Query params mirrored from existing routes: `source` (builtin|custom|all).
- [x] 4.2 Create `scripts/verify-shape.mjs` (plain Node, global `fetch`): given
        `BASE_URL` + `domainSlug`, (a) fetch `/api/quiz-bank/:slug` and the flat
        `/api/questions` + `/api/fill-blank-questions` (same `source`); (b) build
        the localStorage-equivalent snapshot by running the SAME
        `buildQuizBankDocument` over `schema.normalizeQuizToWire(fetchedFlatRows)`;
        (c) assert structural key-set equality (`type`, ancestors,
        `isBuiltIn`, `userId`, variant fields) for every leaf quiz and category
        row; exit 0 on parity, 1 with a diff dump.
- [x] 4.3 Add `"verify:shape": "node scripts/verify-shape.mjs"` to `package.json`.

**Unit 4 complete (2026-08-20):** `GET /api/quiz-bank/:domainSlug` returns the
canonical hierarchical document (builtin access policy, 404 on unknown domain);
`scripts/verify-shape.mjs` proves market ⇄ local parity; `pnpm verify:shape`
wired. `pnpm test` 12/12 pass; `pnpm build` ✓; `pnpm lint` ✓; `pnpm typecheck`
✓. Smoke (`DB_PATH=/tmp/qm-45.sqlite PORT=3945`): quiz-bank doc for `javascript`
→ 10 categories across levels, 74 leaf quizzes; `node scripts/verify-shape.mjs
http://127.0.0.1:3945 javascript builtin` → "shape parity OK" (exit 0);
unknown domain slug → 404.

**Rollback 4**: one commit. Reverting removes the aggregate route + script;
per-entity GET routes remain canonical (Phase 2), nothing else depends on it.

---

## Phase 5 — Client canonicalization (local = market)

**Goal**: localStorage now stores and reads ONLY canonical quiz objects through
`schema.js`; the ad-hoc `type`/`isBuiltIn` sprinkling disappears; `quizNodes.js`
becomes a cache seeded from `/api/domains`.

**Verification**: `pnpm build && pnpm lint && pnpm test`; then
`DB_PATH=/tmp/qm-45.sqlite PORT=3945 node server.js` and in the browser/dev
(`pnpm dev`):
- Editor save of a canonical json → localStorage row has `domainSlug/level/
  categorySlug/type/isBuiltIn/userId`; reload → identical object (no re-normalization drift).
- Export (copy-example + saved-list) JSON === `GET /api/questions` shape for the
  same node.
- `quiz_nodes_v1` still works offline (fallback keeps `DEFAULT_NODE`).

- [x] 5.1 `src/api/quiz.js`:
  - `readLocalCustomQuestions` (`10-29`) →
        `raw.map(normalizeQuizToWire).filter(validateQuizCanonical)` (skips rows that fail);
        same for `readLocalCustomFillBlankQuestions` (`37-56`).
  - `writeLocal…` (`31-35, 58-62`) persist the canonical objects (already
        canonical post-save).
  - Replace node filtering `item.nodeSlug || item.node_slug || resolvedNode`
        (`79, 82, 137, 140`) with `item.domainSlug ?? item.nodeSlug ?? item.node_slug ?? resolvedNode`.
  - `getBuiltInMcqQuestions` (`89-99`) / `getBuiltInFillBlankQuestions`
        (`147-155`): drop the `.map(q => ({...q, type, isBuiltIn}))` sprinkles —
        server now emits canonical.
  - `saveCustomQuestion`/`saveCustomFillBlankQuestion` (`101-123, 157-176`):
        after `validate`, store `const canon = normalizeQuizToWire(payload)` before
        the local write; POST the canonical body.
- [x] 5.2 `src/lib/quizData.js` orchestrators (`1106-1145`): delete the
        `.map((q) => ({ ...q, type: 'mcq' }))` / `type: 'fill-blank'` sprinkles
        (`1117, 1119`); `matchesDifficulty` (`1092`) → filter on `q.level`;
        `matchesCategory` (`1094`) → filter on `q.categorySlug`.
- [x] 5.3 `src/lib/fillBlankData.js` (`355-370`): same; `getFillBlankQuestions`
        filters `q.level` and no type sprinkle.
- [x] 5.4 `src/lib/quizNodes.js`: becomes a **domain cache wrapper**. Keep the
        localStorage keys `quiz_nodes_v1` / `quiz_active_node_v1` and the
        synchronous API (`getQuizNodes`, `getQuizNode`, `getActiveQuizNodeSlug`,
        `setActiveQuizNodeSlug`, `ensureQuizNodeDefaults`, `normalizeQuizNodeSlug`)
        so `Home.jsx:36-40` / `Editor.jsx:23-27` / `Quiz.jsx:23` stay untouched.
        Add `refreshDomainsFromApi()` (async, fetch `/api/domains` → normalize →
        persist cache, fall back to cache on failure) and call it at app boot
        (`src/main.jsx`) and from `Home`/`Editor` mount. `upsertQuizNode`,
        `deleteQuizNode`, `saveQuizNodes` become cache-only no-ops that still
        return/persist locally (guest writes stay local-first, server truth wins
        on next refresh).
- [x] 5.5 `src/api/categories.js`: local write/read produce canonical `categoryToWire`
        objects; drop the manual `isBuiltIn`/`node_slug` object literals
        (`116-141, 122-124`); filter on `domainSlug`.

**Unit 5 complete (2026-08-20):** localStorage stores/reads ONLY canonical quiz
objects (`src/api/quiz.js` `toCanonicalQuiz` = `normalizeQuizToWire` + required-
ancestor filter), node filtering uses `domainSlug ?? nodeSlug ?? node_slug`,
builtin getters no longer sprinkle `type`/`isBuiltIn`; `quizData.js`/`fillBlank
Data.js` orchestrators drop sprinkles and filter `level`/`categorySlug`;
`quizNodes.js` becomes a domain cache with `refreshDomainsFromApi()` (wired at
`main.jsx` boot + Home/Editor mount, new `src/api/domains.js` owns the fetch per
AGENTS §6); `categories.js` canonicalizes to `categoryToWire` on domainSlug, and
the server categories POST/DELETE accept the `domainSlug` alias. `pnpm test`
12/12 pass; `pnpm build` ✓; `pnpm lint` ✓; `pnpm typecheck` ✓. Node sim
proves save→reload has zero re-normalization drift; quiz-bank parity still OK
(74 quizzes, 10 categories).

**Rollback 5**: one commit. Revert restores pre-fix local reads (legacy input is
still accepted by normalization, so nothing breaks by reverting to old keys).

---

## Phase 6 — Editors, consumers, validators, docs

**Goal**: Editor JSON import/export uses the canonical forms + a hierarchy
validator; page consumers filtered on canonical fields; AGENTS.md documents the
contract so the fix is a repo convention, not a one-off.

**Verification**: `pnpm build && pnpm lint && pnpm test && pnpm verify:shape` +
manual: paste the canonical example into both JSON tabs → save succeeds; a quiz
with an `domainSlug`/`level`/`categorySlug` unknown to the current node → error
message; anonymous editor save still stores locally (no hard error).

- [x] 6.1 `src/lib/questionValidation.js`:
  - Update `validateMcqQuestion`/`validateFillBlankQuestion` field checks to the
    canonical ancestors: `level ∈ LEVELS` (import from `./schema.js`), non-empty
    `categorySlug`; keep all localized-text/template/answer/batch-uniformity logic
    (`12-118, 140-188`).
  - Add `export function validateQuizHierarchy(quizzes, hierarchyDoc)`: for each
    quiz asserts `doc.domain.slug === quiz.domainSlug` and
    `quiz.categorySlug ∈ doc.categories.map(c=>c.slug)`; throws `Error` with the
    first offending item (keyed to the schema).
- [x] 6.2 `src/components/editor/JsonEditor.jsx`: `getDynamicExample` (`61-83`)
        emits canonical JSON (`domainSlug`, `level`, `categorySlug`, no `nodeSlug`).
        `handleSave` (`93-115`): `parseQuizFromWire` each item (or
        `normalizeQuizToWire` for tolerant import), then
        `validateQuizHierarchy(parsed, await getQuizBankDocument(nodeSlug))`;
        `saveCustomQuestionsFromJSON` keeps working on canonical objects. Update
        the helper text at `163-165`.
- [x] 6.3 `src/components/editor/FillBlankJsonEditor.jsx`: same for
        `getDynamicExample` (`50-82`) and `handleSave` (`107-135`);
        placeholder text at `226` and field legend (`205-217`) updated to
        `level`/`categorySlug`.
- [x] 6.4 `src/pages/Editor.jsx`: filters `q.difficulty`→`q.level`,
        `q.category`→`q.categorySlug` (`63-64, 72`); drop the `type` sprinkles at
        `53-54`.
- [x] 6.5 `src/pages/Home.jsx`, `src/pages/Quiz.jsx`, `src/pages/Results.jsx`,
        `src/pages/FillBlankQuiz.jsx`: keep URL params (`difficulty`,`category`,
        `node`) but route orchestrator calls with the canonical filters
        (Home `60, 76`; Quiz `19-39`; Results `14`); `getQuestions`/count helpers
        receive `level` values; structural fields unchanged. History page
        (`src/pages/History.jsx`) untouched (server history document keeps
        `difficulty`/`node_slug` shape; not in the quiz contract).
- [x] 6.6 `src/lib/quizData.js` public helpers: rename params to canonical where
        cheap (`getQuestions(level, count, categorySlug, domainSlug)`); keep
        aliases so `src/pages/*` compile, mark old param names `@deprecated` in
        JSDoc comments.
- [x] 6.7 `AGENTS.md` sync (§0/§4): document (a) the canonical quiz contract
        (this file is the reference), (b) `src/lib/schema.js` as the single
        authority + "never hand-roll `type`/`isBuiltIn`/ancestors",
        (c) `node` concept renamed `domain` on the wire, DB columns unchanged,
        (d) new endpoints `/api/domains`, `/api/quiz-bank/:domainSlug`,
        (e) `pnpm test` + `pnpm verify:shape`.

**Unit 6 complete (2026-08-20):** Editor JSON tabs now import/export canonical
forms only (`domainSlug`/`level`/`categorySlug`, no `nodeSlug`) and validate pasted
batches via `parseQuizFromWire` + `validateQuizHierarchy` against the live
`/api/quiz-bank/:domainSlug` document (new client `getQuizBankDocument` in
`src/api/quiz.js`; null-safe offline so anonymous local-first saves keep
working). `questionValidation.js` validates canonical ancestors (`level ∈ LEVELS`
imported from schema.js, non-empty `categorySlug` with legacy `difficulty`/
`category` tolerance); `Editor.jsx` filters/counts on `level`/`categorySlug` (no
`type` sprinkles found — Phase 5 already removed them); `QuestionsList.jsx`
groups on `level`; page URLs keep `difficulty`/`category`/`node` params while
helpers take canonical values; quizData/fillBlankData helpers renamed to
`level`/`categorySlug`/`domainSlug` with `@deprecated` JSDoc aliases; AGENTS.md
§0/§2/§4 document the canonical contract + `pnpm test`/`pnpm verify:shape`.
`pnpm test` 12/12 pass; `pnpm lint` ✓; `pnpm build` ✓; `pnpm typecheck` ✓;
`pnpm verify:shape` → parity OK (74 leaf quizzes, 10 categories); node sim
proves canonical import passes + bad `domainSlug`/`categorySlug` rejected +
legacy keys normalized + hierarchy skipped when doc null.

**Rollback 6**: one commit. Revert restores prior editor/pages; schema module and
server canonical output remain (both harmless to older clients).

---

# Verification plan (locked, run after EVERY unit)

`pnpm build && pnpm lint` mandatory per unit; `pnpm typecheck` where noted (config-pass only, per AGENTS.md §3).

DB smoke template (start per unit with a fresh DB to keep assertions deterministic):

```bash
DB_PATH=/tmp/qm-<unit>.sqlite PORT=39<u> node server.js &   # e.g. 3945
```

Guest read (builtin public):
```bash
curl -s 'http://127.0.0.1:3945/api/questions?source=builtin' \
  | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{const a=JSON.parse(d);console.log('builtin count',a.length);a.forEach(q=>{['type','domainSlug','level','categorySlug','isBuiltIn','userId'].forEach(k=>{if(!(k in q))throw new Error('missing '+k)})});a.forEach(q=>{if(q.source!=='builtin'||q.userId!=='')throw new Error('leak')});console.log('OK')})"
```

Anonymous mutation → 401:
```bash
curl -s -o /dev/null -w '%{http_code}\n' \
  -X POST http://127.0.0.1:3945/api/questions \
  -H 'Content-Type: application/json' -d '{}'                    # expect 401
curl -s -o /dev/null -w '%{http_code}\n' \
  -X POST http://127.0.0.1:3945/api/domains \
  -H 'Content-Type: application/json' -d '{"slug":"python"}'     # expect 401
```

Auth + trial → 200 + `subscriptions` row (requires `CLERK_SECRET_KEY` + a Clerk
test-session Bearer token — mirror Phase-4 verification protocol):
```bash
TOKEN=<clerk-session-token>
curl -s -o /dev/null -w '%{http_code}\n' \
  -X POST http://127.0.0.1:3945/api/questions \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"id":"t-1","type":"mcq","domainSlug":"javascript","level":"beginner","categorySlug":"variables","source":"custom","question":{"en":"q","ka":"q","ru":"q"},"options":{"en":["a","b"],"ka":["a","b"],"ru":["a","b"]},"correctIndex":0,"explanation":{"en":"e","ka":"e","ru":"e"}}'  # expect 200
sqlite3 /tmp/qm-<unit>.sqlite "SELECT user_id,plan,status FROM subscriptions"  # row present, plan='free', status='trial'
sqlite3 /tmp/qm-<unit>.sqlite "SELECT id,node_slug,difficulty,category,user_id FROM custom_questions WHERE id='t-1'"  # node_slug=javascript, difficulty=beginner, category=variables, user_id=clerkid
```
In CLI-less environments (anonymous mode) the 401 assertions are the executable
gate; the trial path is documented for the `CLERK_SECRET_KEY` run (Phase-4 plan
already covers it).

Hierarchy ⇄ local parity:
```bash
node scripts/verify-shape.mjs http://127.0.0.1:3945 javascript   # exit 0
```

Full ancestor chain in payload: asserted by the builtin-read check above
(`type/domainSlug/level/categorySlug` present on every quiz).

Editor manual: paste the canonical mcq + fill-blank examples (Phase 1) into both
tabs → save OK, localStorage row canonical, reload stable.

---

# Risks / tradeoffs / open decisions (F)

1. **Categories under levels?** As of today one category genuinely spans all
   difficulties (see `defaultQuestions` structure — same `category` keys across
   `beginner/intermediate/advanced`; Home computes per-(difficulty, category)
   counts). Locked resolution: **levels are a FILTER axis over questions within
   a category**; the hierarchy doc nests `domain → level → category → quizzes`
   (matching the locked ancestor chain + the Home selection order), and a
   category appears under each level where it has ≥1 quiz. `doc.categories` is
   the complete (flat) catalog so zero-quiz categories are still selectable in
   the UI. The JSON shape expressing this is the `buildQuizBankDocument` output
   in Phase 1.
2. **Normalized tables vs one `quizzes` table with content_json — KEEP
   normalized.** Reasoning: (a) existing seed bugs-free + routes operate on
   `custom_questions`/`fill_blank_questions`/`categories` with per-table
   `user_id` DELETE scoping already shipped (Phase 4A); (b) SQL-level validation
   and future indexes (e.g. `(node_slug, difficulty, category)`) are impossible
   over a JSON column; (c) additive-only migration constraint. The canonical
   JSON is used ONLY as wire/export/import format — the DB is an implementation
   detail behind `schema.js`.
3. **`''` vs `NULL` for system-content `userId` — pick `''`.** Justification:
   it is the existing state (`DEFAULT ''` at `server.js:330-332,338`, legacy rows
   already `''`, JS-truthiness guards `server.js:414,504,601` treat `''` as falsy,
   so no code changes are needed for ownership checks); it needs NO migration
   (a NULL decision would require `UPDATE … SET user_id=NULL WHERE user_id=''` +
   column-default changes + `!=null` guard rewrites). Both work functionally;
   `''` is strictly cheaper and matches the audit's proposed schema
   (`audit-20.08.md:99-101`).
4. **`node_slug` → `domainSlug` migration impact (client/API).** The DB column
   stays `node_slug`; the wire/local field becomes `domainSlug`. Explicit
   acceptance plan: query params accept `domainSlug|nodeSlug|node_slug`
   (Phase 2.7); `src/api/*` failures/tolerances (`item.domainSlug ?? item.nodeSlug
   ?? item.node_slug`) in Phase 5.1; all in-app UI labels ("Node slug") updated to
   "Domain" in Phase 6.7/6.5. Because `schema.js` is the only writer of the
   shape, the drift class is closed; a later phase may rename the DB column
   (additive ALTER + view) without touching the contract.
5. **Per-content `required_tier` — DEFERRED (flagged, not built).** The approved
   Guest→Trial→Pro model gates mutation endpoints wholesale via
   `requireAccessOr403` (`server.js:90-102`). No per-content field/
   entitlements column is added in this phase. When requested, it belongs on the
   canonical quiz (e.g. optional `requiredTier?: 'pro'`) + a `hasAccessFor(content)`
   wrapper — design note only, out of scope here.
6. **`type` sprinkling removal is a one-way hardening.** After Phase 5, any
   hand-rolled `type`/`isBuiltIn`/ancestor in UI code fails validation instead of
   silently producing divergent JSON. This is the point of the phase; builders
   should expect a small number of one-line failures during unit conversion and
   fix them via `schema.js`, never by re-adding sprinkles.

## Open items (tracked, not blocking)

- `src/pages/FillBlankQuiz.jsx` orphan (not routed — see audit `21-22`): leave
  for a backlog cleanup; do NOT delete it here (it still compiles).
- Renaming SQLite columns `difficulty/category/node_slug` → canonical physical
  names: future phase (additive), intentionally not done now.
- Server-side validation hardening of POST bodies beyond canonicalization
  (`server.js` still trusts `parseQuizFromWire`-mapped values) — Phase-4 plan's
  open item, not this phase's.

## Notes

- This plan is a partner to `plan-docs/phase-04-stripe-billing-plan.md`
  (Phase 4) and the internalization of `plan-docs/Audit/audit-20.08.md` §3/§7/§8
  gaps. It supersedes any earlier hand-rolled JSON-merge reasoning.
- Only `plan-docs/*` was written by plan-mode; no application source changed.
- Commits must be delegated to `@git-commit` (AGENTS.md §5), local-only.

## Interrupted
<!-- DO NOT EDIT — set by system if max-steps triggers -->
---
type: execution
status: draft
date: 2026-08-20
validated_by: build-agent
depends_on: [phase-03.5-complete]
tags: [stripe, billing, subscriptions, entitlement, ownership, express, sqlite, phase-4]
---

# QuizMaster V2 — Phase 4 Plan: Stripe Billing + Ownership

Goal: add paid subscriptions (Stripe Checkout) and per-user ownership of custom
content to the existing React 19 / Vite 8 / Express 5 / SQLite app, using one
central `hasAccess()` authorization seam. Persistence stays **server-authoritative
SQLite** (no Postgres pivot now); entitlement source of truth is the SQLite
`subscriptions` table (not Clerk `privateMetadata`).

This plan implements **Blueprint v3 §3** (Phase 4 scope) and is a partner to
`plan-docs/subscriptions-stripe-plan.md` and the audit
`plan-docs/Audit/audit-20.08.md`. It supersedes the old plan's "Free tier with
artificial limits" thinking — the approved business model is **Guest → Trial →
Pro** (no separate Free tier).

## Business model (approved 2026-08-20)

```
Guest (anonymous)  — built-in quizzes only; custom content inaccessible
   ↓ Clerk Sign Up
Trial (14 days, lazy-provisioned) — full custom-content access
   ↓ Trial expires
Pro (Stripe subscription)         — full custom-content access continues
```

- No artificial limits (10-questions / 7-days type) — rejected.
- `plan` and `status` are separate fields: `plan: free|pro`,
  `status: trial|active|past_due|canceled`.
- `TRIAL_DAYS` is configurable via env (default 14), never hardcoded.
- Trial is stored in our SQLite (`subscriptions.trial_ends_at`), **not** a
  Stripe native trial object (no trial-lifecycle webhooks).
- Built-in content (`source='builtin'`) is fully outside billing logic —
  public, immutable, available to everyone including guests.

## Approved decisions (Q-A → Q-E)

| # | Decision |
|---|---|
| Q-A | Trial — **lazy-provisioning**: `hasAccess()` creates the `subscriptions` row on first authenticated POST/DELETE on custom-content routes. **GET never starts a trial.** |
| Q-B | `@stripe/react-stripe-js` + `@stripe/stripe-js` + `stripe-vendor` chunk — **removed** (React 19 peer conflict; hosted Checkout does not need them). |
| Q-C | `custom_questions.id` / `fill_blank_questions.id` — **collision-resistant** (`crypto.randomUUID()` on refresh/new) + scoped ownership (`user_id` column, existing PK kept, queries always filter by `user_id`). |
| Q-D | `POST /api/subscriptions/portal` — **deferred**; MVP scope = checkout + status + webhook only. |
| Q-E | CORS — `origin: process.env.CLIENT_ORIGIN || '*'` (restrict in production). |
| Storage | SQLite stays (Postgres **not** adopted). |
| Entitlement source | SQLite `subscriptions` table — not Clerk `privateMetadata` (query flexibility + 8KB metadata limit). |

## Refinements (locked, must be written into implementation)

1. **Route-protection change is intentional, not a regression.** `GET
   /api/questions?source=custom` becomes auth-scoped: guests see only
   `source='builtin'`; authenticated users see only their own custom rows.
   AGENTS.md's "every GET is public" wording is updated in Unit 4D to match.
2. **Webhook raw body — option B:** `express.json({ verify: (req,_res,buf) =>
   { req.rawBody = buf } })` — minimal routing change, safe for all routes.
   Stripe signature check reads `req.rawBody`. (`server.js` currently uses a
   global `app.use(express.json())` at line 18.)
3. **Trial-start boundary:** trial starts **only** on the first authenticated
   POST/DELETE on custom-content routes. `GET` requests (including
   `GET /api/subscriptions`) must **never** provision a trial row. Critical
   detail — plain page view of the app must not start the 14-day clock.
4. **Webhook idempotency:** all webhook handlers use `INSERT OR IGNORE` /
   `ON CONFLICT` patterns keyed by `stripe_subscription_id` /
   `stripe_customer_id`; every successfully-processed event returns `200`
   (4xx/5xx = Stripe will retry). `checkout.session.completed` re-delivery
   must not error.

## Current state (verified live on 2026-08-20)

- Stack: React 19.2.8, Vite 8.2.1 (Rolldown), Express 5.2.1,
  react-router-dom 7.18.2, Clerk Core 3 (`@clerk/react` + `@clerk/express`),
  SQLite (`sqlite`/`sqlite3`), pnpm-only, Node ≥20.9.0.
- **`stripe` server SDK: NOT installed** (present in none of
  `package.json`/`node_modules`). npm latest: **v22.5.0**, supports Node 18+
  LTS — fully compatible with our engine floor. It is **server-side only**
  (imported by `server.js`/lib), never enters the Vite bundle; no
  `manualChunks` impact.
- **`@stripe/react-stripe-js@3.10.0`** peer deps: `react >=16.8 <20` — a
  **React 19 conflict**; hosted Checkout (redirect to `session.url`) does not
  need it. Removal planned (Unit 4D).
- `@stripe/stripe-js@5.10.0` — installed, unused in `src/` (grep confirms).
- `vite.config.js:33-34` has a `stripe-vendor` manualChunk for `/@stripe/` —
  currently dead (tree-shaken; no `stripe` chunk in `dist/`).

### Schema (as-is, `server.js:180-249`)

| Table | Today | Phase 4 change |
|---|---|---|
| `custom_questions` | `id PK`, category, question, options, correctIndex, explanation, difficulty, `node_slug`, `source` | + `user_id TEXT DEFAULT ''` (`ensureColumn`) |
| `fill_blank_questions` | `id PK`, category, difficulty, codeSnippet, instruction, template, answers, wordBank, explanation, `node_slug`, `source` | + `user_id TEXT DEFAULT ''` |
| `categories` | `slug, label, node_slug, source`, PK (`node_slug, slug`) | + `user_id TEXT DEFAULT ''` |
| `quiz_history` | already `user_id` (Phase 3) | unchanged |
| `subscriptions` | **does not exist** | **new table** |

`ensureColumn()` pattern exists (`server.js:96-100`, used at 240-245) —
reuse it for the three `user_id` columns and for `.env` defaults.

### Route inventory (as-is)

- Public GET: `GET /api/categories` (:251), `GET /api/questions` (:313),
  `GET /api/fill-blank-questions` (:376), `/health`.
- `requireAuthOrReject`: `POST /api/categories` (:282),
  `DELETE /api/categories/:slug` (:302), `POST /api/questions` (:339),
  `DELETE /api/questions/:id` (:366), `POST /api/fill-blank-questions` (:401),
  `DELETE /api/fill-blank-questions/:id` (:431), `GET`/`POST /api/history`
  (:441/:451).
- `requireAuthOrReject` = `requireAuth()` when `CLERK_SECRET_KEY` set, else
  401-rejecting middleware (`server.js:33-35`).
- No `/api/subscriptions/*` routes exist today.

### Client layer (as-is)

- `src/api/auth.js` — `isSignedIn()`, `isAuthEnabled()`, token store
  (`quiz_auth_token_v1`); Bearer attached in `src/api/client/httpClient.js:16-19`.
- `src/api/quiz.js` — `getCustomQuestions` merges `local + remote` with
  `mergeById` (:77-92); `saveCustomQuestion` writes localStorage first, then
  best-effort POST (:100-131). **No auth-branch today** — Phase 2 fail-safe.
- `src/api/categories.js` — same local-first pattern (:108-149).
- Client/API guards: `isSignedIn()` is not yet consulted in `quiz.js` /
  `categories.js`; `/history` route guarded in `src/App.jsx:22-29`.

## Design

### `hasAccess(userId)` / trial provisioning — the single authorization seam

```js
// server.js (or src/lib/server/entitlements.js — plain Node relative import)
const TRIAL_DAYS = Number(process.env.TRIAL_DAYS || 14);

async function getSubscription(userId) {
  return db.get(
    'SELECT * FROM subscriptions WHERE user_id = ?', [userId]
  );
}

// Trial start boundary (Refinement 3): called ONLY from mutation handlers.
async function provisionTrialIfNeeded(userId) {
  const row = await getSubscription(userId);
  if (row) return row;                            // idempotent — never reset clock
  const trialEndsAt = new Date(Date.now() + TRIAL_DAYS * 86400_000).toISOString();
  await db.run(
    `INSERT INTO subscriptions (user_id, plan, status, trial_ends_at, updated_at)
     VALUES (?, 'free', 'trial', ?, ?)`,
    [userId, trialEndsAt, new Date().toISOString()]
  );
  return getSubscription(userId);
}

// True if the user may access custom content.
async function hasAccess(userId) {
  const sub = await getSubscription(userId);
  if (!sub) return false;                         // no row, not provisioned → no access (guest path)
  if (sub.status === 'active' && sub.plan === 'pro') return true;
  if (sub.status === 'trial') {
    return !sub.trial_ends_at || Date.parse(sub.trial_ends_at) > Date.now();
  }
  // past_due / canceled → no custom-content access (history stays readable via own auth)
  return false;
}

async function requireAccessOr403(req, res) {
  // Called AFTER requireAuthOrReject; req.auth.userId (Clerk) or a 401-verified user.
  const { userId } = getAuth(req) ?? {};
  if (!userId) return res.status(401).json({ error: 'Authentication required' });
  const sub = await provisionTrialIfNeeded(userId);       // on first mutation only
  if (!(await hasAccess(userId))) {
    return res.status(403).json({ error: 'Pro subscription required', requiredPlan: 'pro' });
  }
  return userId;
}
```

Rules (locked):
- `hasAccess` is the **only** entitlement check; no scattered `isTrial`/`isPro`
  branches in routers.
- **Trial provisioning happens only inside mutation handlers** (POST/DELETE
  custom-content routes), after `requireAuthOrReject`. GET handlers never call
  `provisionTrialIfNeeded`.
- After trial expiry WITHOUT subscription → 403 (custom content) but the user
  still exists as a signed-in user with own history (existing `/history`
  behavior unchanged).
- `GET /api/subscriptions` reports the current row; returns `plan:'free',
  status:null` (or the actual row) when no row exists — a display value, never
  a provisioning side effect.

### Unit 4A — Schema + Ownership + Entitlement seam

1. `ensureColumn('custom_questions', 'user_id', "user_id TEXT DEFAULT ''")`;
   same for `fill_blank_questions` and `categories`.
2. New `subscriptions` table (CREATE TABLE IF NOT EXISTS):

```sql
CREATE TABLE IF NOT EXISTS subscriptions (
  user_id               TEXT PRIMARY KEY,           -- Clerk userId
  stripe_customer_id    TEXT,
  stripe_subscription_id TEXT,
  plan                  TEXT NOT NULL DEFAULT 'free',   -- 'free'|'pro'
  status                TEXT NOT NULL DEFAULT 'inactive',-- 'trial'|'active'|'past_due'|'canceled'
  trial_ends_at         TEXT,
  current_period_end    TEXT,
  updated_at            TEXT
);
```

3. Server-side ownership enforcement:
   - `POST /api/questions`, `POST /api/fill-blank-questions`,
     `POST /api/categories`: `user_id = requireAccessOr403(req, res)`; insert
     writes that `user_id`.
   - `DELETE /api/questions/:id`, `DELETE /api/fill-blank-questions/:id`,
     `DELETE /api/categories/:slug`: `requireAccessOr403` + scope the WHERE
     with both id/slug AND `user_id`.
   - All queries on the three tables add `AND user_id = ?` for authenticated
     reads; guests get `source='builtin'` only (see Refinement 1).
4. `crypto.randomUUID()` id generation (Q-C): when the client does not supply
   an `id` (or supplies a legacy timestamp id), server replaces it with
   `crypto.randomUUID()` — persistent legacy rows (`user_id=''`) are simply
   invisible to everyone (no backfill), matching the "legacy rows invisible"
   Phase-3 acceptance for history.
5. `hasAccess()` / `requireAccessOr403()` / `provisionTrialIfNeeded()` in a
   server lib (plain Node relative import from `server.js`; keep out of
   `src/lib`, which may not import `/api` and is eslint-excluded — use
   `./src/server/entitlements.js` or inline in `server.js`).
6. `GET /api/questions?source=custom` (and siblings) become auth-scoped
   (Refinement 1): anonymous/insufficient users get builtin-only responses.

### Unit 4B — Stripe Billing API

1. `pnpm add stripe` → pin `^22.5.0` (server-side only).
2. `POST /api/subscriptions/checkout` (`requireAuthOrReject`):
   - Requires `STRIPE_SECRET_KEY` configured (else 503 "billing not configured").
   - Find-or-create Stripe Customer: `stripe.customers.search({ query:
     'metadata["userId"]:"'+userId+'"' })` or `create` with
     `metadata: { userId }`; store `stripe_customer_id` in `subscriptions`.
   - Create Checkout Session: `mode: 'subscription'`, one `priceId`
     (`STRIPE_PRICE_ID` env), `success_url`/`cancel_url` from
     `CLIENT_ORIGIN`, `client_reference_id: userId` and `metadata.userId`,
     `subscription_data.metadata: { userId }`.
   - Persist `stripe_customer_id` on the `subscriptions` row (upsert
     whichever fields exist). Return `{ url: session.url }`.
3. `GET /api/subscriptions` (`requireAuthOrReject`): return the row (plan,
   status, trial_ends_at, current_period_end) or `{ plan:'free', status:null }`.
   **No provisioning side effect** (Refinement 3).
4. `POST /api/webhooks/stripe`:
   - Route registered **before** the global `express.json()` json parsing that
     also captures raw body — see Refinement 2: change `app.use(express.json())`
     at `server.js:18` to `express.json({ verify: (req,_res,buf) => {
     req.rawBody = buf } })`.
   - Verify `Stripe-Signature` with `STRIPE_WEBHOOK_SECRET` and `req.rawBody`;
     on failure return 400 (Stripe retries).
   - Events handled: `checkout.session.completed` (map userId from
     `client_reference_id`/`metadata`, upsert customer+subscription ids),
     `customer.subscription.updated` and `customer.subscription.deleted`
     (set status active/past_due/canceled + current_period_end from
     `subscription.status`/`current_period_end`).
   - Idempotent (`INSERT OR IGNORE`/upsert keyed by stripe ids); all handled
     events return 200 (Refinement 4).
5. Env vars (`.env.example`, never commit real values):
   `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ID`,
   `CLIENT_ORIGIN`, `TRIAL_DAYS`.

### Unit 4C — Client behavior-shift

- `src/api/quiz.js` / `src/api/categories.js`: when `isAuthEnabled() &&
  isSignedIn()`, treat the server as **source of truth**: reads fetch from
  `/api/*` and no longer merge global localStorage custom content the same way
  (only own rows are returned anyway after Unit 4A scoping). LocalStorage
  remains the cache/offline-fallback and the only store for anonymous guests
  (behavior unchanged for guests).
- Minimal paywall UI: on `GET /api/subscriptions` → `plan:'free'`/403 from a
  mutation, show a lock-overlay + "Go Pro" CTA on custom-content surfaces
  (Editor, Settings). **Never a security mechanism** — server enforces.
- `isSignedIn()`/`hasSubscription` Gating helper in `src/api/` (auth-aware).

### Unit 4D — Cleanup + Production-safety

- Remove `@stripe/react-stripe-js` + `@stripe/stripe-js` from `package.json` +
  lockfile; delete the `stripe-vendor` manualChunk rule in `vite.config.js`.
- `.env.example`: add `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
  `STRIPE_PRICE_ID`, `CLIENT_ORIGIN`, `TRIAL_DAYS`.
- CORS: `app.use(cors())` → `origin: process.env.CLIENT_ORIGIN || '*'`.
- AGENTS.md/README sync (update: route-protection wording per Refinement 1,
  Stripe wiring §0, auth now includes subscriptions; note the new envs).

## Blast radius

- **Schema migration**: additive columns, existing dev DB rows keep running;
  legacy rows (`user_id=''`) become invisible on custom-content queries.
  `DELETE ... WHERE id=?` changes to `WHERE id=? AND user_id=?` — a guest with
  no session cannot delete others' rows (already the case, now enforced).
- **Client read path**: changing `getCustomQuestions` merge logic touches the
  local-first fail-safe — must keep guest/local path intact; only diverges for
  authenticated sessions.
- **Global reads**: built-in content must remain visible to everyone — any
  WHERE-clause change must special-case `source='builtin'` (kept public).
- **Webhook route**: adding raw-body capture to the global json() does not
  affect other routes (verify size limits unchanged).
- **Id generation change**: existing rows keep old ids; new rows get
  `crypto.randomUUID()` — no client invariant depends on id format other than
  string comparisons.

## Verification plan

Per-Unit checks (mirror Phase 3.5 protocol):

- `pnpm build`, `pnpm lint`, `pnpm typecheck` — required after every unit.
- Route smoke on `DB_PATH=/tmp/... PORT=39xy node server.js`:
  - Guest: `GET /api/questions?source=custom` → builtin rows only (no custom);
    `POST /api/questions` → 401.
  - Signed-in (Clerk) trial user: first `POST /api/questions` → 200 + creates
    `subscriptions` row (`status:'trial'`, `trial_ends_at ≈ now+14d`);
    second POST → 200 and same `trial_ends_at` (idempotent, clock not reset).
  - `GET /api/subscriptions` → does NOT create/provision a row (verified by
    row-count before/after) and never resets the clock.
  - Trial-expired (backdate `trial_ends_at`): mutation → 403.
  - Pro: mock `subscriptions` row (`plan:'pro', status:'active'`) → mutation 200;
    `status:'canceled'` → 403.
  - `id`-collision test: two users, same timestamp id → no cross-delete/overwrite.
  - Webhook fixtures: replay `checkout.session.completed` twice → 200 both
    times, exactly one upsert; invalid `Stripe-Signature` → 400.
- **Stripe CLI** local: `stripe listen --forward-to
  http://127.0.0.1:3001/api/webhooks/stripe` for live signature-verified
  webhook simulation (recorded in AGENTS.md/plan, not a CI hard dependency).

## Rollback points

- Per Unit (4A → 4B → 4C → 4D) one commit, each independently verifiable:
  4A schema+ownership+hasAccess−already usable standalone (guests unaffected,
  auth behavior new); 4B billing routes gated by key presence (no 503 if no
  `STRIPE_SECRET_KEY`); 4C client read-path (reverts to local-first merge);
  4D cleanup/env/CORS (reverts independently). A failed unit fixes in place
  before moving on — no half-done billing state lands in a commit.

## Open items (tracked, not blocking)

- `FillBlankQuiz.jsx` orphan cleanup — separate backlog item (not Phase 4).
- Guest-history UX (401 → sign-in prompt) — backlog (Refinement-adjacent, not
  Phase 4 scope).
- Customer Portal (`POST /api/subscriptions/portal`) — deferred per Q-D.
- Production host (Render + persistent disk, `DB_PATH` → disk) — Phase 5.
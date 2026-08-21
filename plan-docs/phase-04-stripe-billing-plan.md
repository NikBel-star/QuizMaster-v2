---
type: execution
status: completed
date: 2026-08-21
validated_by: build-agent
depends_on: [phase-e3-dormant-period-plan]
tags: [stripe, billing, subscriptions, entitlement, ownership, express, sqlite, phase-4]
---

# QuizMaster V2 — Phase 4 Plan: Stripe Billing (Updated for E2/E3)

Goal: add paid subscriptions (Stripe Checkout) to the existing React 19 / Vite 8 /
Express 5 / SQLite app. **Unit 4A is already completed** (Phase 4A + E1-E3); this
plan covers **Units 4B-4D** only.

The existing `requiredTier`/`getEffectiveTier()`/dormant-logic (E2/E3) means
Stripe webhook's job is **simplified**: only update `subscriptions.plan`/`status`,
and the rest (`requiredTier`-derivation, dormant-grace) works automatically.

## Business model (approved, updated for E3)

```
Guest (anonymous)  — built-in quizzes only; custom content inaccessible
   ↓ Clerk Sign Up
Trial (14 days, lazy-provisioned) — full custom-content access
   ↓ Trial expires
Dormant (14 days, grace) — content readable, mutations blocked
   ↓ Pro activated during dormant
Pro (Stripe subscription) — full custom-content access continues
   ↓ Dormant expires without Pro
Locked — content exists but inaccessible (never deleted)
```

- No artificial limits (10-questions / 7-days type) — rejected.
- `plan` and `status` are separate fields: `plan: free|pro`,
  `status: trial|active|past_due|canceled`.
- `TRIAL_DAYS` and `DORMANT_DAYS` configurable via env (default 14 each).
- Trial is stored in our SQLite (`subscriptions.trial_ends_at`), **not** a
  Stripe native trial object (no trial-lifecycle webhooks).
- Dormant period is derived: `trial_ends_at + DORMANT_MS` (no stored column).
- Built-in content (`source='builtin'`) is fully outside billing logic —
  public, immutable, available to everyone including guests.

## Completed units (Phase 4A + E1-E3)

| Unit | Status | Commits |
|------|--------|---------|
| 4A — Schema + Ownership + Entitlement seam | ✅ | (committed) |
| E1 — Full Canonical Closure | ✅ | `dcec369` → `054a4b2` |
| E2 — Tier/Role Schema + Seam | ✅ | `e628df7` → `78dff0c` |
| E3 — Dormant Period | ✅ | `659ee42` → `c011770` |

### What's already implemented

- `subscriptions` table with `user_id`, `plan`, `status`, `trial_ends_at`, etc.
- `hasAccess(userId)` with dormant grace period (E3.2)
- `getEffectiveTier(userId)` with dormant logic (E3.3)
- `requireAccessOr403(req, res)` returning `{ userId, role }` with dormant restriction (E2.3, E3.4)
- `hasAccessFor(userId, quiz)` for tier-based content filtering (E2.3)
- `requiredTier` field on canonical quiz contract (E2.1)
- Role model: `getRole(userId)` with `ADMIN_USER_IDS` env var (E2.2)
- `DORMANT_DAYS` env var (E3.1)

## Current schema (post-E3)

| Table | Columns |
|-------|---------|
| `custom_questions` | `id PK`, `category`, `question`, `options`, `correctIndex`, `explanation`, `difficulty`, `node_slug`, `source`, `user_id`, `required_tier` |
| `fill_blank_questions` | `id PK`, `category`, `difficulty`, `codeSnippet`, `instruction`, `template`, `answers`, `wordBank`, `explanation`, `node_slug`, `source`, `user_id`, `required_tier` |
| `categories` | `slug`, `label`, `node_slug`, `source`, `user_id` — PK (`node_slug, slug`) |
| `domains` | `slug PK`, `label`, `is_default`, `user_id`, `source`, `created_at` |
| `quiz_history` | `id PK`, `score`, `correct`, `total`, `date`, `difficulty`, `category`, `node_slug`, `user_id` |
| `subscriptions` | `user_id PK`, `stripe_customer_id`, `stripe_subscription_id`, `plan`, `status`, `trial_ends_at`, `current_period_end`, `updated_at` |

## Current authorization functions (post-E3)

```js
// server.js — already implemented

const TRIAL_DAYS = Number(process.env.TRIAL_DAYS) || 14;
const DORMANT_DAYS = Number(process.env.DORMANT_DAYS) || 14;
const DORMANT_MS = DORMANT_DAYS * 24 * 60 * 60 * 1000;

function getRole(userId) {
  if (!userId) return 'guest';
  if (ADMIN_USER_IDS.has(userId)) return 'admin';
  return 'app_user';
}

function isInDormantPeriod(sub) {
  if (!sub || sub.status !== 'trial' || !sub.trial_ends_at) return false;
  const trialEnd = Date.parse(sub.trial_ends_at);
  if (trialEnd > Date.now()) return false;
  return Date.now() < trialEnd + DORMANT_MS;
}

async function getEffectiveTier(userId) {
  const sub = await getSubscription(userId);
  if (!sub) return 'trial';
  if (sub.plan === 'pro' && sub.status === 'active') return 'pro';
  if (sub.status === 'trial') {
    if (!sub.trial_ends_at || Date.parse(sub.trial_ends_at) > Date.now()) return 'trial';
    if (isInDormantPeriod(sub)) return 'trial';
  }
  return 'trial';
}

async function hasAccess(userId) {
  if (!userId) return false;
  const sub = await getSubscription(userId);
  if (!sub) return false;
  if (sub.status === 'active' && sub.plan === 'pro') return true;
  if (sub.status === 'trial') {
    if (!sub.trial_ends_at || Date.parse(sub.trial_ends_at) > Date.now()) return true;
    if (isInDormantPeriod(sub)) return true;
  }
  return false;
}

async function hasAccessFor(userId, quiz) {
  const role = getRole(userId);
  if (role === 'admin') return true;
  if (quiz?.requiredTier === 'free') return true;
  if (!userId) return false;
  return hasAccess(userId);
}

async function requireAccessOr403(req, res) {
  const userId = getAuthUserId(req);
  if (!userId) { res.status(401).json({ error: 'Authentication required' }); return null; }
  const role = getRole(userId);
  if (role === 'admin') return { userId, role };
  await provisionTrialIfNeeded(userId);
  const sub = await getSubscription(userId);
  if (isInDormantPeriod(sub)) {
    res.status(403).json({ error: 'Pro subscription required to create content', requiredPlan: 'pro' });
    return null;
  }
  if (!(await hasAccess(userId))) {
    res.status(403).json({ error: 'Pro subscription required', requiredPlan: 'pro' });
    return null;
  }
  return { userId, role };
}
```

## Remaining scope: Units 4B-4D

### Unit 4B — Stripe Billing API

**Goal**: Stripe Checkout, subscription status endpoint, webhook handler.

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
   - Route registered **before** the global `express.json()` — use raw-body
     capture: `express.json({ verify: (req,_res,buf) => { req.rawBody = buf } })`.
   - Verify `Stripe-Signature` with `STRIPE_WEBHOOK_SECRET` and `req.rawBody`;
     on failure return 400 (Stripe retries).
   - Events handled:
     - `checkout.session.completed`: map userId from `client_reference_id`/`metadata`,
       upsert customer+subscription ids, set `plan='pro'`, `status='active'`.
     - `customer.subscription.updated`: update `status` and `current_period_end`.
     - `customer.subscription.deleted`: set `status='canceled'`.
   - **Key insight**: webhook only updates `plan`/`status` — `requiredTier`-derivation
     and dormant-grace logic work automatically via `getEffectiveTier()`/`hasAccess()`.
   - Idempotent (`INSERT OR IGNORE`/upsert keyed by stripe ids); all handled
     events return 200 (Refinement 4).

5. Env vars (`.env.example`):
   - `STRIPE_SECRET_KEY` — Stripe API key
   - `STRIPE_WEBHOOK_SECRET` — webhook endpoint secret
   - `STRIPE_PRICE_ID` — subscription price ID
   - `CLIENT_ORIGIN` — frontend URL for checkout redirect

### Unit 4C — Client behavior-shift

**Goal**: auth-aware read path, minimal paywall UI.

- `src/api/quiz.js` / `src/api/categories.js`: when `isAuthEnabled() &&
  isSignedIn()`, treat the server as **source of truth**: reads fetch from
  `/api/*` and no longer merge global localStorage custom content the same way
  (only own rows are returned anyway after Unit 4A scoping). LocalStorage
  remains the cache/offline-fallback and the only store for anonymous guests
  (behavior unchanged for guests).
- Minimal paywall UI: on `GET /api/subscriptions` → `plan:'free'`/403 from a
  mutation, show a lock-overlay + "Go Pro" CTA on custom-content surfaces
  (Editor, Settings). **Never a security mechanism** — server enforces.
  Leverage existing `requiredTier` badge (E2.5) for tier display.
- `isSignedIn()`/`hasSubscription` Gating helper in `src/api/` (auth-aware).

### Unit 4D — Cleanup + Production-safety

**Goal**: remove dead dependencies, env docs, CORS, AGENTS.md sync.

- Remove `@stripe/react-stripe-js` + `@stripe/stripe-js` from `package.json` +
  lockfile; delete the `stripe-vendor` manualChunk rule in `vite.config.js`.
- `.env.example`: ensure `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
  `STRIPE_PRICE_ID`, `CLIENT_ORIGIN` are documented (already has `TRIAL_DAYS`,
  `DORMANT_DAYS`, `ADMIN_USER_IDS` from E2/E3).
- CORS: `app.use(cors())` → `origin: process.env.CLIENT_ORIGIN || '*'`.
- AGENTS.md sync:
  - Update route-protection wording per Refinement 1.
  - Add Stripe env vars documentation.
  - Note subscription webhook behavior.

## Refinements (locked)

1. **Route-protection change is intentional, not a regression.** `GET
   /api/questions?source=custom` becomes auth-scoped: guests see only
   `source='builtin'`; authenticated users see only their own custom rows.
   AGENTS.md's "every GET is public" wording is updated in Unit 4D.
2. **Webhook raw body — option B:** `express.json({ verify: (req,_res,buf) =>
   { req.rawBody = buf } })` — minimal routing change, safe for all routes.
   Stripe signature check reads `req.rawBody`.
3. **Trial-start boundary:** trial starts **only** on the first authenticated
   POST/DELETE on custom-content routes. `GET` requests (including
   `GET /api/subscriptions`) must **never** provision a trial row.
4. **Webhook idempotency:** all webhook handlers use `INSERT OR IGNORE` /
   `ON CONFLICT` patterns keyed by `stripe_subscription_id` /
   `stripe_customer_id`; every successfully-processed event returns `200`
   (4xx/5xx = Stripe will retry).

## Blast radius

- **Stripe SDK**: server-side only (`stripe` package), never enters Vite bundle.
- **Webhook route**: adding raw-body capture to the global json() does not
  affect other routes (verify size limits unchanged).
- **Client read path**: changing `getCustomQuestions` merge logic touches the
  local-first fail-safe — must keep guest/local path intact; only diverges for
  authenticated sessions.
- **CORS change**: `CLIENT_ORIGIN` env var required for production; `'*'` for dev.

## Verification plan

Per-Unit checks (mirror Phase 3.5 protocol):

- `pnpm build`, `pnpm lint`, `pnpm typecheck` — required after every unit.
- **Unit 4B smoke**:
  - `STRIPE_SECRET_KEY` not set → `POST /api/subscriptions/checkout` → 503.
  - `GET /api/subscriptions` → returns current row or `{ plan:'free', status:null }`.
  - Webhook fixture replay: `checkout.session.completed` twice → 200 both
    times, exactly one upsert; invalid `Stripe-Signature` → 400.
  - `customer.subscription.deleted` → `status='canceled'` → mutations 403.
- **Unit 4C smoke**:
  - Signed-in user: `GET /api/questions?source=custom` → server-only (no localStorage merge).
  - Anonymous user: behavior unchanged (localStorage fallback).
  - Paywall UI: `plan:'free'` → lock overlay on Editor.
- **Stripe CLI** local: `stripe listen --forward-to
  http://127.0.0.1:3001/api/webhooks/stripe` for live signature-verified
  webhook simulation.

## Rollback points

- Per Unit (4B → 4C → 4D) one commit, each independently verifiable:
  4B billing routes gated by key presence (no 503 if no `STRIPE_SECRET_KEY`);
  4C client read-path (reverts to local-first merge);
  4D cleanup/env/CORS (reverts independently).

## Open items (tracked, not blocking)

- Customer Portal (`POST /api/subscriptions/portal`) — deferred per Q-D.
- Production host (Render + persistent disk, `DB_PATH` → disk) — Phase 5.
- Admin dashboard UI — Future Phase (E2 scope: minimal-scope, role-check only).
- Content cleanup for abandoned accounts — Future Phase.

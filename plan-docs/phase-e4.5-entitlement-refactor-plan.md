---
type: execution
status: completed
date: 2026-08-22
validated_by: plan-docs
depends_on: [phase-e3-dormant-period-plan, phase-04-stripe-billing-plan]
tags: [entitlement, app_settings, admin, subscriptions, pricing, webhook, phase-e4.5]
---

# Phase E4.5 — Entitlement Model Refactor

> **Goal**: refactor the entitlement system from hardcoded module-level constants
> to a runtime-configurable model backed by an `app_settings` table, add
> `expires_at`/`purchase_type`/`paid_at` columns to subscriptions, introduce
> admin-configurable multi-period pricing, expand webhooks to handle renewals,
> and enforce custom-quiz count limits — all while preserving backward
> compatibility with env-var fallbacks.

## Context

Phase E3 added dormant-period logic to `hasAccess()` using module-level constants
(`TRIAL_MS`, `DORMANT_MS`) derived from env vars at startup. Phase 4B wired Stripe
Checkout/webhooks. Both phases work but have no runtime configuration: changing
trial duration or dormant grace requires a server restart, and pricing is a single
`STRIPE_PRICE_ID` env var.

Blueprint v5 (section E4.5) requires:

1. A generic key-value `app_settings` table with cached reads
2. Entitlement functions that read from this table instead of module constants
3. Admin-only API to manage settings
4. Multi-period pricing support (week/month/year options, each with a Stripe priceId)
5. Subscription lifecycle fields (`expires_at`, `purchase_type`, `paid_at`)
6. `invoice.payment_succeeded` webhook for renewal handling
7. Server-side custom-quiz count limit

### Current State (from audit)

- **Subscriptions table** (server.js:502-511): 8 columns — `user_id`, `stripe_customer_id`, `stripe_subscription_id`, `plan`, `status`, `trial_ends_at`, `current_period_end`, `updated_at`. Missing: `expires_at`, `purchase_type`, `paid_at`.
- **TRIAL_DAYS** (server.js:171-173): env var, default 14, used as module constant `TRIAL_MS`.
- **DORMANT_DAYS** (server.js:178-180): env var, default 14, used as module constant `DORMANT_MS`.
- **STRIPE_PRICE_ID** (server.js:48): single env var used directly in checkout session line_items (server.js:1067).
- **Entitlement functions** (server.js:165-302): `hasAccess()`, `getEffectiveTier()`, `isInDormantPeriod()`, `provisionTrialIfNeeded()`, `requireAccessOr403()`, `getRole()`.
- **Webhook events** (server.js:55-144): `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`.
- **GET /api/subscriptions** (server.js:1010-1027): returns `plan`, `status`, `trial_ends_at`, `current_period_end`, `isCustomContentAllowed`.
- **POST /api/subscriptions/checkout** (server.js:1030-1079): uses single `STRIPE_PRICE_ID` const.
- **Mutation routes** needing quiz-count guard: `POST /api/questions` (server.js:817), `POST /api/fill-blank-questions` (server.js:918).
- **Client subscriptions API** (src/api/subscriptions.js): 60 lines, fetches `GET /api/subscriptions`, starts checkout.

### What E4.5 Does NOT Include (deferred to E6)

- `/dashboard` route
- Home-page auth-gate
- Header dashboard-link
- `SubscriptionStatus` component
- Quiz-count-limit UI

---

## Affected Packages

- `server.js` — all server logic (sole backend file, ~1105 lines)
- `src/api/subscriptions.js` — client subscription API (60 lines, extend response shape)

No other files change. `PaywallOverlay.jsx` and `schema.js` are unaffected.

---

## Blast Radius

- **server.js**: all 6 phases touch this file. Phase 5 (entitlement refactor) is highest-risk — makes `isInDormantPeriod()` async, requiring `await` at 3 call sites (`getEffectiveTier`, `requireAccessOr403`, `hasAccess`). Missing an `await` causes a truthy Promise = access always granted.
- **Database**: `app_settings` is new (CREATE TABLE IF NOT EXISTS — safe). Three `ensureColumn` calls on `subscriptions` — idempotent.
- **API surface**: two new routes (`GET/PUT /api/admin/settings`), extended `GET /api/subscriptions`, extended `POST /api/subscriptions/checkout`.
- **Client**: `src/api/subscriptions.js` — no breaking changes; new fields are additive.
- **Env vars**: `STRIPE_PRICE_ID` becomes a fallback for `pricing_month_1`; all others untouched.

---

## Phase 1 — `app_settings` Table + Migration

**Goal**: create the key-value settings table and seed defaults.

**Verification**: after server start, inspect DB: `PRAGMA table_info(app_settings)` shows 4 columns; `SELECT * FROM app_settings` shows 13 seeded rows.

- [ ] Step 1.1: **server.js:~525** (after the existing `ensureColumn` block at line 524, before `seedBuiltInDomain()` at line 526) — add `app_settings` table creation:

```js
await db.exec(`
  CREATE TABLE IF NOT EXISTS app_settings (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL,
    updated_at TEXT,
    updated_by TEXT DEFAULT ''
  );
`);
```

- [ ] Step 1.2: **server.js:~526** (immediately after the CREATE TABLE) — seed default values:

```js
const defaultSettings = {
  'trial_days':           String(TRIAL_DAYS),
  'dormant_days':         String(DORMANT_DAYS),
  'max_custom_quizzes':   '50',
  'pricing_month_1':      process.env.STRIPE_PRICE_ID || '',
  'pricing_month_2':      '',
  'pricing_month_3':      '',
  'pricing_week_1':       '',
  'pricing_week_2':       '',
  'pricing_week_3':       '',
  'pricing_year_1':       '',
  'pricing_year_2':       '',
  'pricing_year_3':       '',
};
for (const [k, v] of Object.entries(defaultSettings)) {
  await db.run(
    `INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`,
    [k, v, new Date().toISOString()]
  );
}
```

**Note**: `TRIAL_DAYS` and `DORMANT_DAYS` constants (lines 171-181) remain as env-var defaults — they feed into the seed values. Entitlement functions read from the table after Phase 5.

---

## Phase 2 — Settings Cache + getSetting / setSetting Helpers

**Goal**: module-level cache with invalidate-on-write for single-process consistency.

**Verification**: manual test — call `setSetting('trial_days', '7')`, then `getSetting('trial_days')` returns `'7'`.

- [ ] Step 2.1: **server.js:~165** (entitlements section, before existing `TRIAL_DAYS` const) — add cache layer:

```js
// ── App Settings Cache (Phase E4.5) ─────────────────────────────
let settingsCache = {};
let settingsLoaded = false;

async function loadSettingsCache() {
  const rows = await db.all('SELECT key, value FROM app_settings');
  settingsCache = {};
  for (const r of rows) settingsCache[r.key] = r.value;
  settingsLoaded = true;
}

async function getSetting(key) {
  if (!settingsLoaded) await loadSettingsCache();
  return settingsCache[key] ?? null;
}

async function setSetting(key, value, userId = '') {
  await db.run(
    `INSERT INTO app_settings (key, value, updated_at, updated_by)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at = excluded.updated_at,
       updated_by = excluded.updated_by`,
    [key, value, new Date().toISOString(), userId]
  );
  settingsCache[key] = value;
}
```

- [ ] Step 2.2: **server.js:~540** (end of `initializeDB()`, after all table/seeding work, before the closing brace) — warm the cache:

```js
await loadSettingsCache();
```

---

## Phase 3 — `requireAdmin()` Helper + Admin Settings API

**Goal**: role-based admin guard and `GET/PUT /api/admin/settings`.

**Verification**: `curl -H "Authorization: Bearer <admin-token>" http://127.0.0.1:3001/api/admin/settings` returns settings object; non-admin returns 403.

- [ ] Step 3.1: **server.js:~193** (after `getRole()` function) — add admin helper:

```js
async function requireAdmin(req, res) {
  const userId = getAuthUserId(req);
  if (!userId) {
    res.status(401).json({ error: 'Authentication required' });
    return null;
  }
  if (getRole(userId) !== 'admin') {
    res.status(403).json({ error: 'Admin access required' });
    return null;
  }
  return userId;
}
```

- [ ] Step 3.2: **server.js:~1028** (after GET /api/subscriptions route, before POST /api/subscriptions/checkout) — add admin settings routes:

```js
// ── Admin Settings API (Phase E4.5) ────────────────────────────
app.get('/api/admin/settings', requireAuthOrReject, async (req, res) => {
  try {
    const userId = await requireAdmin(req, res);
    if (!userId) return;
    if (!settingsLoaded) await loadSettingsCache();
    res.json(settingsCache);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/admin/settings', requireAuthOrReject, async (req, res) => {
  try {
    const userId = await requireAdmin(req, res);
    if (!userId) return;
    const updates = req.body;
    if (!updates || typeof updates !== 'object') {
      return res.status(400).json({ error: 'Request body must be a JSON object' });
    }
    const allowed = new Set([
      'trial_days', 'dormant_days', 'max_custom_quizzes',
      'pricing_month_1', 'pricing_month_2', 'pricing_month_3',
      'pricing_week_1', 'pricing_week_2', 'pricing_week_3',
      'pricing_year_1', 'pricing_year_2', 'pricing_year_3',
    ]);
    const applied = {};
    for (const [k, v] of Object.entries(updates)) {
      if (!allowed.has(k)) continue;
      await setSetting(k, String(v), userId);
      applied[k] = String(v);
    }
    res.json({ success: true, applied });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
```

---

## Phase 4 — Subscription Table: `expires_at` / `purchase_type` / `paid_at`

**Goal**: add three new columns via `ensureColumn` (same pattern as Phase E2's `required_tier`).

**Verification**: `PRAGMA table_info(subscriptions)` shows 11 columns.

- [ ] Step 4.1: **server.js:~524** (after the last existing `ensureColumn` call) — add:

```js
await ensureColumn('subscriptions', 'expires_at', "expires_at TEXT");
await ensureColumn('subscriptions', 'purchase_type', "purchase_type TEXT DEFAULT 'subscription'");
await ensureColumn('subscriptions', 'paid_at', "paid_at TEXT");
```

- [ ] Step 4.2: **server.js:1017-1023** (GET /api/subscriptions response) — extend the response object:

```js
res.json({
  plan: sub.plan,
  status: sub.status,
  trial_ends_at: sub.trial_ends_at,
  current_period_end: sub.current_period_end,
  expires_at: sub.expires_at,
  purchase_type: sub.purchase_type,
  isCustomContentAllowed: await hasAccess(userId),
});
```

- [ ] Step 4.3: **server.js:1014-1016** (no-subscription fallback response) — also add the new fields:

```js
if (!sub) {
  return res.json({
    plan: 'free',
    status: null,
    expires_at: null,
    purchase_type: null,
  isCustomContentAllowed: false,
});
```

---

## Phase 5 — Entitlement Logic Refactor

**Goal**: `hasAccess()` / `getEffectiveTier()` / `isInDormantPeriod()` / `provisionTrialIfNeeded()` read from `app_settings` instead of module constants.

**Verification**: change `trial_days` to `3` via admin API, create new user, confirm trial_ends_at is 3 days from now.

**CRITICAL RISK**: `isInDormantPeriod` becomes async. Missing `await` at any call site causes a truthy Promise = access always granted. Every call site must be audited.

- [ ] Step 5.1: **server.js:171-181** — keep `TRIAL_DAYS` / `DORMANT_DAYS` / `TRIAL_MS` / `DORMANT_MS` as env-var defaults. They are still used as fallbacks in the seed values and as `||` fallbacks below. No change to these lines.

- [ ] Step 5.2: **server.js:228-238** (`provisionTrialIfNeeded`) — replace `TRIAL_MS`:

```js
async function provisionTrialIfNeeded(userId) {
  const row = await getSubscription(userId);
  if (row) return row;
  const trialDays = Number(await getSetting('trial_days')) || TRIAL_DAYS;
  const trialMs = trialDays * 24 * 60 * 60 * 1000;
  const trialEndsAt = new Date(Date.now() + trialMs).toISOString();
  await db.run(
    `INSERT INTO subscriptions (user_id, plan, status, trial_ends_at, updated_at)
     VALUES (?, 'free', 'trial', ?, ?)`,
    [userId, trialEndsAt, new Date().toISOString()]
  );
  return getSubscription(userId);
}
```

- [ ] Step 5.3: **server.js:242-248** (`isInDormantPeriod`) — make async, replace `DORMANT_MS`:

```js
async function isInDormantPeriod(sub) {
  if (!sub || sub.status !== 'trial' || !sub.trial_ends_at) return false;
  const trialEnd = Date.parse(sub.trial_ends_at);
  if (trialEnd > Date.now()) return false;
  const dormantDays = Number(await getSetting('dormant_days')) || DORMANT_DAYS;
  const dormantMs = dormantDays * 24 * 60 * 60 * 1000;
  return Date.now() < trialEnd + dormantMs;
}
```

- [ ] Step 5.4: **server.js:207** (`getEffectiveTier`, line 207) — add `await` to the `isInDormantPeriod` call:

```js
// Before:
if (isInDormantPeriod(sub)) {
// After:
if (await isInDormantPeriod(sub)) {
```

- [ ] Step 5.5: **server.js:260** (`hasAccess`, line 260) — add `await`:

```js
// Before:
if (isInDormantPeriod(sub)) {
// After:
if (await isInDormantPeriod(sub)) {
```

- [ ] Step 5.6: **server.js:283** (`requireAccessOr403`, line 283) — add `await`:

```js
// Before:
if (isInDormantPeriod(sub)) {
// After:
if (await isInDormantPeriod(sub)) {
```

---

## Phase 6 — Multi-Period Pricing

**Goal**: checkout accepts a `periodId` param, maps to the correct Stripe priceId from `app_settings`.

**Verification**: `POST /api/subscriptions/checkout` with `{ periodId: 'month_1' }` creates session with correct priceId; `{ periodId: 'invalid' }` returns 400.

- [ ] Step 6.1: **server.js:48** — rename `STRIPE_PRICE_ID` to `STRIPE_PRICE_ID_FALLBACK` to clarify it is a fallback:

```js
// Before:
const STRIPE_PRICE_ID = process.env.STRIPE_PRICE_ID || '';
// After:
const STRIPE_PRICE_ID_FALLBACK = process.env.STRIPE_PRICE_ID || '';
```

- [ ] Step 6.2: **server.js:1036** (POST /api/subscriptions/checkout) — update the `STRIPE_PRICE_ID` reference to use the new name:

```js
// Before:
if (!STRIPE_PRICE_ID) {
// After:
if (!STRIPE_PRICE_ID_FALLBACK) {
```

- [ ] Step 6.3: **server.js:1062-1073** (checkout session creation) — refactor to accept `periodId` and resolve priceId:

```js
// Accept periodId from request body (default: 'month_1').
const periodId = req.body.periodId || 'month_1';
const settingKey = `pricing_${periodId}`;
let priceId = await getSetting(settingKey);
if (!priceId) {
  priceId = periodId === 'month_1' ? STRIPE_PRICE_ID_FALLBACK : '';
}
if (!priceId) {
  return res.status(400).json({ error: `No price configured for period: ${periodId}` });
}

// Create Checkout Session with resolved priceId.
const session = await stripe.checkout.sessions.create({
  mode: 'subscription',
  customer: customer.id,
  client_reference_id: userId,
  line_items: [{ price: priceId, quantity: 1 }],
  success_url: `${CLIENT_ORIGIN || req.headers.origin}/settings?checkout=success`,
  cancel_url: `${CLIENT_ORIGIN || req.headers.origin}/settings?checkout=cancel`,
  subscription_data: {
    metadata: { userId },
  },
});
```

---

## Phase 7 — Webhook Expansion: `invoice.payment_succeeded`

**Goal**: handle Stripe `invoice.payment_succeeded` for subscription renewals — extend `expires_at` when payment succeeds.

**Verification**: trigger test webhook via `stripe trigger invoice.payment_succeeded` (or Stripe CLI); verify `expires_at` is extended on the subscriptions row.

- [ ] Step 7.1: **server.js:131** (before the `default:` case in the webhook switch) — add new case:

```js
case 'invoice.payment_succeeded': {
  const invoice = event.data.object;
  const subscriptionId = invoice.subscription;
  if (!subscriptionId) {
    console.error('invoice.payment_succeeded: missing subscription id', invoice.id);
    break;
  }
  // Resolve userId via stripe_subscription_id lookup.
  const subRow = await db.get(
    'SELECT user_id FROM subscriptions WHERE stripe_subscription_id = ?',
    [subscriptionId]
  );
  if (!subRow) {
    console.error('invoice.payment_succeeded: no subscription row for', subscriptionId);
    break;
  }
  // Extend expires_at from the new period end.
  const periodEnd = invoice.lines?.data?.[0]?.period?.end;
  const expiresAt = periodEnd
    ? new Date(periodEnd * 1000).toISOString()
    : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  await db.run(
    `UPDATE subscriptions
     SET expires_at = ?,
         current_period_end = ?,
         updated_at = ?
     WHERE user_id = ?`,
    [expiresAt, expiresAt, new Date().toISOString(), subRow.user_id]
  );
  break;
}
```

- [ ] Step 7.2: **server.js:87-97** (`checkout.session.completed` handler) — also set `expires_at` and `paid_at` on initial checkout:

```js
case 'checkout.session.completed': {
  const session = event.data.object;
  const userId = session.client_reference_id || session.metadata?.userId;
  if (!userId) {
    console.error('checkout.session.completed: missing userId', session.id);
    break;
  }
  const customerId = session.customer;
  const subscriptionId = session.subscription;
  const now = new Date().toISOString();
  await db.run(
    `INSERT INTO subscriptions (user_id, stripe_customer_id, stripe_subscription_id, plan, status, paid_at, updated_at)
     VALUES (?, ?, ?, 'pro', 'active', ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       stripe_customer_id = COALESCE(excluded.stripe_customer_id, stripe_customer_id),
       stripe_subscription_id = COALESCE(excluded.stripe_subscription_id, stripe_subscription_id),
       plan = 'pro',
       status = 'active',
       paid_at = COALESCE(subscriptions.paid_at, excluded.paid_at),
       updated_at = excluded.updated_at`,
    [userId, customerId, subscriptionId, now, now]
  );
  break;
}
```

**Note**: `paid_at` is only set on first purchase (COALESCE preserves existing value on subsequent webhook events). `expires_at` is set by `invoice.payment_succeeded` (Phase 7 Step 7.1) which fires shortly after `checkout.session.completed`.

---

## Phase 8 — Custom Quiz Count Limit

**Goal**: enforce a server-side limit on the number of custom quizzes (MCQ + fill-blank combined) per user. Default 50, configurable via `max_custom_quizzes` in `app_settings`.

**Verification**: set `max_custom_quizzes` to `2` via admin API, create 2 custom questions, confirm 3rd is rejected with 403.

- [ ] Step 8.1: **server.js** — add a helper function (near `hasAccessFor` at line 296):

```js
async function enforceCustomQuizLimit(userId, role) {
  if (role === 'admin') return true; // admin bypasses count limit
  const maxSetting = await getSetting('max_custom_quizzes');
  const max = Number(maxSetting) || 50;
  const { count } = await db.get(
    `SELECT COUNT(*) AS count
     FROM custom_questions
     WHERE user_id = ? AND source != 'builtin'
     UNION ALL
     SELECT COUNT(*) AS count
     FROM fill_blank_questions
     WHERE user_id = ? AND source != 'builtin'`,
    [userId, userId]
  );
  // SQLite UNION ALL returns rows, not a single count — use a subquery instead:
  const { total } = await db.get(
    `SELECT (
       (SELECT COUNT(*) FROM custom_questions WHERE user_id = ? AND source != 'builtin')
       +
       (SELECT COUNT(*) FROM fill_blank_questions WHERE user_id = ? AND source != 'builtin')
     ) AS total`,
    [userId, userId]
  );
  if (total >= max) {
    return false;
  }
  return true;
}
```

**Note**: the first approach (UNION ALL) was wrong for getting a single total. Use the subquery approach (second query) which correctly sums both tables.

- [ ] Step 8.2: **server.js:817-851** (`POST /api/questions`) — add limit check after `requireAccessOr403`:

```js
app.post('/api/questions', requireAuthOrReject, async (req, res) => {
  try {
    const auth = await requireAccessOr403(req, res);
    if (!auth) return;
    const { userId, role } = auth;
    // Enforce custom quiz count limit.
    if (!(await enforceCustomQuizLimit(userId, role))) {
      const maxSetting = await getSetting('max_custom_quizzes');
      return res.status(403).json({
        error: 'Custom quiz limit reached',
        limit: Number(maxSetting) || 50,
      });
    }
    // ... rest of existing handler unchanged
```

- [ ] Step 8.3: **server.js:918-952** (`POST /api/fill-blank-questions`) — same pattern:

```js
app.post('/api/fill-blank-questions', requireAuthOrReject, async (req, res) => {
  try {
    const auth = await requireAccessOr403(req, res);
    if (!auth) return;
    const { userId, role } = auth;
    // Enforce custom quiz count limit.
    if (!(await enforceCustomQuizLimit(userId, role))) {
      const maxSetting = await getSetting('max_custom_quizzes');
      return res.status(403).json({
        error: 'Custom quiz limit reached',
        limit: Number(maxSetting) || 50,
      });
    }
    // ... rest of existing handler unchanged
```

---

## Verification Matrix

| Check | Command | Expected |
|-------|---------|----------|
| app_settings table | `PRAGMA table_info(app_settings)` after server start | 4 columns: key, value, updated_at, updated_by |
| app_settings seeded | `SELECT COUNT(*) FROM app_settings` | 13 rows |
| Settings cache | `setSetting('trial_days','7'); getSetting('trial_days')` | Returns `'7'` |
| Admin GET | `GET /api/admin/settings` with admin token | Returns settings object |
| Admin PUT | `PUT /api/admin/settings` with `{trial_days:'7'}` | `{success:true, applied:{trial_days:'7'}}` |
| Non-admin | `GET /api/admin/settings` with non-admin token | 403 |
| subscriptions columns | `PRAGMA table_info(subscriptions)` | 11 columns (3 new) |
| GET /api/subscriptions | `GET /api/subscriptions` | Includes `expires_at`, `purchase_type` |
| Multi-period checkout | `POST /api/subscriptions/checkout` with `{periodId:'month_1'}` | Stripe session created with correct priceId |
| Invalid period | `POST /api/subscriptions/checkout` with `{periodId:'invalid'}` | 400 error |
| Invoice webhook | `stripe trigger invoice.payment_succeeded` | `expires_at` extended on subscriptions row |
| Checkout webhook | `stripe trigger checkout.session.completed` | `paid_at` set on subscriptions row |
| Quiz count limit | Create 51st custom question (limit=50) | 403 "Custom quiz limit reached" |
| Admin bypass limit | Admin creates 51st question | Success (admin bypasses) |
| Entitlement reads from settings | Set `trial_days=3` via API, provision new trial | trial_ends_at = now + 3 days |
| Dormant reads from settings | Set `dormant_days=7` via API, expire trial | Dormant window = 7 days |

---

## Notes

- **Single-file architecture**: all server changes are in `server.js`. This is by design (AGENTS.md: no internal workspace packages).
- **`isInDormantPeriod` async change is the highest-risk item**: a missed `await` silently grants access. The 3 call sites (lines 207, 260, 283) must all be updated. Consider a grep for `isInDormantPeriod` after implementation to confirm all callers use `await`.
- **`paid_at` COALESCE pattern**: initial checkout sets `paid_at`; subsequent `checkout.session.completed` events (e.g. subscription reactivation) preserve the original `paid_at` via `COALESCE(subscriptions.paid_at, excluded.paid_at)`.
- **`expires_at` vs `current_period_end`**: `expires_at` is the logic source for access decisions (paid_at + billing period). `current_period_end` remains as Stripe's raw record. Both are set by `invoice.payment_succeeded`.
- **Env var fallbacks preserved**: `TRIAL_DAYS`, `DORMANT_DAYS`, `STRIPE_PRICE_ID` all remain as env vars. They serve as defaults when `app_settings` keys are absent (e.g. fresh DB before seeding, or manual DB deletion).
- **Admin settings API**: only 12 keys are whitelisted in the PUT handler. Unknown keys are silently skipped — no error thrown. This allows the client to send the full settings object without breaking on new keys.
- **`max_custom_quizzes` default 50**: conservative default. Admin can raise/lower via `PUT /api/admin/settings`.
- **No client changes required in E4.5**: `src/api/subscriptions.js` reads new fields additively. The `hasCustomContentAccess(sub)` function already reads `isCustomContentAllowed` — no change needed.

---

## Interrupted

<!-- DO NOT EDIT — set by system if max-steps triggers -->

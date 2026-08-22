---
type: execution
status: completed
date: 2026-08-21
depends_on: [phase-e1-canonical-closure-plan, phase-04-stripe-billing-plan]
tags: [tier, role, access-control, admin, requiredTier, hasAccessFor, phase-e2]
---

# Phase E2 — Tier/Role Schema + Seam

> **Goal**: add `requiredTier` field to the canonical quiz contract, implement a
> minimal role model (admin vs app_user), and extend the entitlement seam so
> admin users can manage any content and set `requiredTier='free'`.

## Context

Phase 4A (`9fca4f3`) established the entitlement seam: `hasAccess(userId)` checks
the `subscriptions` table for active `pro` or valid `trial`; `requireAccessOr403`
wraps this as a route-level guard. Phase E1 closed the canonical consistency gaps.

This phase adds **per-content tier gating** (`requiredTier`) and **role-based
admin bypass** per Blueprint v4 §B.2-B.4.

### Current State (from audit)

- **`hasAccess(userId)`** (server.js:88-98): checks `subscriptions` table — `pro` + `active` → true, `trial` + not expired → true, else false.
- **`requireAccessOr403(req, res)`** (server.js:103-115): auth → provision trial → hasAccess → 403 if denied. Returns userId.
- **`subscriptions` table** (server.js:315-324): `user_id`, `plan` (free/pro), `status` (inactive/trial/active/past_due/canceled), `trial_ends_at`, `current_period_end`.
- **No admin concept exists** — all authenticated users with active subscriptions are equal.
- **8 mutation routes** use `requireAccessOr403`: POST/DELETE on domains, categories, questions, fill-blank-questions.
- **`source` field**: `builtin` (system) vs `custom` (user-created). `isBuiltIn` derived.

## Design Decisions

### D.1 — `requiredTier` default for existing rows

**Decision: `DEFAULT 'free'`** for the new column on existing tables.

Justification:
- `ensureColumn` adds the column with `DEFAULT 'free'` — all existing custom rows become `free`-accessible immediately (no regression).
- Builtin rows already have `source='builtin'` which maps to `requiredTier='free'` by definition.
- New content gets tier assigned at creation time based on the rules below.
- This is conservative: no existing content loses access.

### D.2 — Role model: env var allowlist

**Decision: `ADMIN_USER_IDS` env var** (comma-separated Clerk userIds).

Justification:
- Minimal scope (Blueprint §B.3: "allowlist, not full RBAC").
- No new DB table needed — env var is sufficient for a small number of admins.
- `ADMIN_USER_IDS` is explicit, auditable, and works in all deployment modes (Render env vars, `.env` for local).
- `getRole(userId)` reads the env var at call time (no caching needed — it's a string split, called rarely).

### D.3 — `requiredTier` assignment rules

```
source='builtin'  → requiredTier='free'  (always, derived like isBuiltIn)
source='custom' + role='admin'   → requiredTier from request body (admin chooses: 'free'|'trial'|'pro')
source='custom' + role='app_user' → requiredTier = getEffectiveTier(userId) → 'trial'|'pro'
```

**Critical: `getEffectiveTier(userId)` derives tier from `subscriptions.status`, NOT `subscriptions.plan`:**

```js
async function getEffectiveTier(userId) {
  const sub = await getSubscription(userId);
  if (!sub) return 'trial';                       // not provisioned → trial (will be created on mutation)
  if (sub.plan === 'pro' && sub.status === 'active') return 'pro';
  return 'trial';                                 // status='trial'|'inactive'|'past_due'|'canceled' → trial
}
```

**Why not `sub.plan`?** The `subscriptions` table has `plan: 'free'|'pro'` and `status: 'inactive'|'trial'|'active'|'past_due'|'canceled'`. Trial users have `plan='free', status='trial'`. Using `sub.plan` would return `'free'` for trial users, violating D.3 intent (app_user cannot set `requiredTier='free'`).

- Admin can set `requiredTier='free'` on custom content → makes it guest-accessible.
- App_user cannot choose tier — it's derived from their subscription status at creation time.
- `requiredTier` is immutable after creation (only admin can change via re-POST).

### D.4 — `hasAccessFor(userId, quiz)` vs `hasAccess(userId)`

`hasAccess(userId)` stays as-is (checks subscription status only). `hasAccessFor(userId, quiz)` wraps it with tier logic:

```
getRole(userId) → role
quiz.requiredTier === 'free' → ALLOW (all, including guest)
role === 'admin' → ALLOW (always)
role === 'guest' (userId null) → BLOCK
quiz.requiredTier ∈ {'trial','pro'} → hasAccess(userId)
```

This is called in GET routes to filter visible content, not just in mutation guards.

---

## Unit E2.1 — `requiredTier` in Schema + DB

**Goal**: `requiredTier` field on canonical quiz object; DB column added via `ensureColumn`; `quizToDb` maps it.

### Changes

- [ ] **E2.1.1** `src/lib/schema.js`:
  - Add `TIERS = ['free', 'trial', 'pro']` constant (alongside `LEVELS`, `SOURCES`).
  - In `normalizeQuizToWire` base object (line ~88): add `requiredTier: pick(input, 'requiredTier') || 'free'`, validated against `TIERS`.
  - In `quizToDb` MCQ columns (line ~157): add `required_tier` → `quiz.requiredTier`.
  - In `quizToDb` fill-blank columns (line ~175): same.
  - Export `TIERS`.

- [ ] **E2.1.2** `server.js` — `initializeDB()`:
  ```js
  await ensureColumn('custom_questions', 'required_tier', "required_tier TEXT DEFAULT 'free'");
  await ensureColumn('fill_blank_questions', 'required_tier', "required_tier TEXT DEFAULT 'free'");
  ```

- [ ] **E2.1.3** `server.js` — POST routes:
  - `POST /api/questions` (line ~629): when building the quiz object for `quizToDb`, set `requiredTier` based on role:
    ```js
    const role = getRole(userId);
    const requiredTier = role === 'admin'
      ? (q.requiredTier || 'free')          // admin chooses (default: free)
      : await getEffectiveTier(userId);      // app_user: derives from subscription status → 'trial'|'pro'
    ```
    Pass `requiredTier` into the canonical object before `quizToDb`.
  - `POST /api/fill-blank-questions`: same pattern.
  - Note: `getEffectiveTier(userId)` is defined in E2.2 as a reusable helper (see §D.3).

- [ ] **E2.1.4** `server.js` — GET routes:
  - `GET /api/questions`: add `required_tier` to SELECT columns; map via `normalizeQuizToWire` (which now reads it).
  - `GET /api/fill-blank-questions`: same.
  - `GET /api/quiz-bank/:domainSlug`: quizzes already go through `normalizeMcqToWire`/`normalizeFillBlankToWire` — they'll pick up `requiredTier` automatically.

- [ ] **E2.1.5** `src/lib/schema.test.js` — add test: `requiredTier` round-trip (canonical → db → canonical), default value, enum validation.

**Verification**: `pnpm build && pnpm lint && pnpm test`; DB smoke — `curl /api/questions` returns `requiredTier` on every quiz.

**Blast radius**: `src/lib/schema.js` (add field + column mapping), `server.js` (ensureColumn + POST/GET routes), `src/lib/schema.test.js`.

---

## Unit E2.2 — Role Model (`getRole`) + `getEffectiveTier`

**Goal**: `getRole(userId)` function; `getEffectiveTier(userId)` helper; `ADMIN_USER_IDS` env var; role used in `requireAccessOr403`.

### Changes

- [ ] **E2.2.1** `server.js` — add env var loading:
  ```js
  const ADMIN_USER_IDS = new Set(
    (process.env.ADMIN_USER_IDS || '').split(',').map(s => s.trim()).filter(Boolean)
  );
  ```

- [ ] **E2.2.2** `server.js` — add `getRole` function:
  ```js
  function getRole(userId) {
    if (!userId) return 'guest';
    if (ADMIN_USER_IDS.has(userId)) return 'admin';
    return 'app_user';
  }
  ```

- [ ] **E2.2.3** `server.js` — add `getEffectiveTier` helper (§D.3):
  ```js
  async function getEffectiveTier(userId) {
    const sub = await getSubscription(userId);
    if (!sub) return 'trial';
    if (sub.plan === 'pro' && sub.status === 'active') return 'pro';
    return 'trial';
  }
  ```
  Used by E2.1.3 and E2.3.5 for app_user tier derivation.

- [ ] **E2.2.4** `server.js` — export `getRole` for client-side use if needed (or keep server-only if role is only checked server-side).

- [ ] **E2.2.5** `.env.example` — add `ADMIN_USER_IDS=` (empty by default).

- [ ] **E2.2.6** `AGENTS.md` — document the role model and env var.

**Verification**: `pnpm build && pnpm lint`; test with `ADMIN_USER_IDS=test-admin-id` — `getRole('test-admin-id')` returns `'admin'`.

**Blast radius**: `server.js` (new functions + env var), `.env.example`, `AGENTS.md`.

---

## Unit E2.3 — `hasAccessFor(userId, quiz)` + Admin Bypass

**Goal**: `hasAccessFor` implements Blueprint §B.4 logic; admin bypass in mutation routes.

### Changes

- [ ] **E2.3.1** `server.js` — add `hasAccessFor`:
  ```js
  async function hasAccessFor(userId, quiz) {
    const role = getRole(userId);
    if (role === 'admin') return true;
    if (quiz?.requiredTier === 'free') return true;
    if (!userId) return false; // guest
    return hasAccess(userId); // trial or pro
  }
  ```

- [ ] **E2.3.2** `server.js` — extend `requireAccessOr403` to return role:
  ```js
  async function requireAccessOr403(req, res) {
    const userId = getAuthUserId(req);
    if (!userId) {
      res.status(401).json({ error: 'Authentication required' });
      return null;
    }
    const role = getRole(userId);
    if (role === 'admin') return { userId, role }; // admin bypasses subscription check
    await provisionTrialIfNeeded(userId);
    if (!(await hasAccess(userId))) {
      res.status(403).json({ error: 'Pro subscription required', requiredPlan: 'pro' });
      return null;
    }
    return { userId, role };
  }
  ```
  **Breaking change**: callers currently destructure `const userId = await requireAccessOr403(req, res)`. Now it returns `{ userId, role }`. All 8 call sites need updating.

- [ ] **E2.3.3** `server.js` — update all 8 mutation route handlers to destructure `{ userId, role }` instead of just `userId`.

- [ ] **E2.3.4** `server.js` — admin bypass in ownership checks:
  - `POST /api/questions` (line ~623-626): admin skips `source === 'builtin'` id-reassign and `user_id !== userId` 409 check.
  - `POST /api/fill-blank-questions` (line ~710-713): same.
  - `POST /api/categories` (line ~531-535): admin skips builtin check and cross-user 409.
  - `POST /api/domains` (line ~366-370): same.
  - `DELETE` routes: admin can delete any content (remove `AND user_id = ?` for admin, or use `OR ? = 'admin'` in SQL).

- [ ] **E2.3.5** `server.js` — admin can set `requiredTier` on any content:
  - In POST routes, when `role === 'admin'`, accept `req.body.requiredTier` and pass it through.
  - When `role === 'app_user'`, ignore `req.body.requiredTier` and derive via `getEffectiveTier(userId)` (§D.3).

**Verification**: `pnpm build && pnpm lint && pnpm test`; test with admin userId — can create/delete any content; test with app_user — can only manage own content.

**Blast radius**: `server.js` (requireAccessOr403 return shape change + 8 route handlers + ownership checks).

---

## Unit E2.4 — GET Route Tier Filtering

**Goal**: GET routes filter content by `requiredTier` and user role.

### Changes

- [ ] **E2.4.1** `server.js` `GET /api/questions`:
  - After fetching rows, filter by `hasAccessFor(userId, quiz)`:
    ```js
    const role = getRole(userId);
    const visible = questions.filter(q => hasAccessFor(userId, q));
    ```
  - Builtin quizzes (`requiredTier='free'`) are always visible.
  - Custom quizzes with `requiredTier='trial'` or `'pro'` are visible only to users with active subscription.

- [ ] **E2.4.2** `server.js` `GET /api/fill-blank-questions`: same filtering.

- [ ] **E2.4.3** `server.js` `GET /api/quiz-bank/:domainSlug`: quizzes in the hierarchical doc are already normalized; add filtering before `buildQuizBankDocument`.

- [ ] **E2.4.4** `server.js` `GET /api/categories`: categories don't have `requiredTier` (tier is per-quiz, not per-category). No change needed.

**Verification**: `pnpm build && pnpm lint`; test — guest sees only `requiredTier='free'` content; authenticated user sees `free` + their trial/pro content.

**Blast radius**: `server.js` (3 GET route handlers).

---

## Unit E2.5 — Client-Side Tier Awareness

**Goal**: Client displays tier info; editor shows tier for admin users.

### Changes

- [ ] **E2.5.1** `src/api/quiz.js` — `getBuiltInMcqQuestions` / `getBuiltInFillBlankQuestions`: no change (builtin is always `free`).

- [ ] **E2.5.2** `src/components/editor/QuestionsList.jsx` — display `requiredTier` badge next to each question (for admin users).

- [ ] **E2.5.3** `src/components/editor/JsonEditor.jsx` — `getDynamicExample`: add `requiredTier: "free"` to the example JSON.

- [ ] **E2.5.4** `src/components/editor/FillBlankJsonEditor.jsx`: same.

**Verification**: `pnpm build && pnpm lint`; editor shows tier badge for admin.

**Blast radius**: `src/components/editor/` (3 files, display-only changes).

---

## Verification Plan (post-all-units)

```bash
# Full build + lint + test
pnpm build && pnpm lint && pnpm test

# Typecheck
pnpm typecheck

# Shape parity
DB_PATH=/tmp/qm-e2.sqlite PORT=3960 node server.js &
pnpm verify:shape
```

### DB Smoke — requiredTier

```bash
# Start fresh DB
DB_PATH=/tmp/qm-e2.sqlite PORT=3960 node server.js &

# Builtin quizzes should have requiredTier='free'
curl -s 'http://127.0.0.1:3960/api/questions?source=builtin' \
  | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{const a=JSON.parse(d);a.forEach(q=>{if(q.requiredTier!=='free')throw new Error('builtin tier: '+q.requiredTier)});console.log('OK:',a.length,'quizzes, all free')})"
```

### Admin Access

```bash
# With ADMIN_USER_IDS=<test-id>, admin can create content with requiredTier='free'
TOKEN=<clerk-session-token>
curl -s -X POST http://127.0.0.1:3960/api/questions \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"id":"admin-1","type":"mcq","domainSlug":"javascript","level":"beginner","categorySlug":"variables","source":"custom","requiredTier":"free","question":{"en":"q","ka":"q","ru":"q"},"options":{"en":["a","b"],"ka":["a","b"],"ru":["a","b"]},"correctIndex":0,"explanation":{"en":"e","ka":"e","ru":"e"}}'
# → 200 (admin can set requiredTier='free')

# Guest can see admin-created free content
curl -s 'http://127.0.0.1:3960/api/questions?source=custom' \
  | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{const a=JSON.parse(d);const free=a.filter(q=>q.requiredTier==='free');console.log('free custom:',free.length)})"
```

### App-User Tier Assignment

```bash
# App-user creates content → requiredTier = getEffectiveTier(userId)
# Trial user (plan='free', status='trial') → requiredTier='trial'
# Pro user (plan='pro', status='active') → requiredTier='pro'
curl -s -X POST http://127.0.0.1:3960/api/questions \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"id":"user-1","type":"mcq","domainSlug":"javascript","level":"beginner","categorySlug":"variables","source":"custom","question":{"en":"q","ka":"q","ru":"q"},"options":{"en":["a","b"],"ka":["a","b"],"ru":["a","b"]},"correctIndex":0,"explanation":{"en":"e","ka":"e","ru":"e"}}'
# → requiredTier should be 'trial' (or 'pro' if user has active pro subscription)

sqlite3 /tmp/qm-e2.sqlite "SELECT id, required_tier FROM custom_questions WHERE id='user-1'"
```

---

## Risks / Tradeoffs

1. **`requireAccessOr403` return shape change**: Currently returns `userId` (string), now returns `{ userId, role }`. All 8 call sites must be updated atomically. This is the highest-risk change in E2.
2. **Migration safety**: `ensureColumn` with `DEFAULT 'free'` is idempotent and safe. Existing rows get `free` — no access regression.
3. **Admin bypass scope**: Admin can delete any content, including other users' custom content. This is by design (Blueprint §B.3) but should be documented.
4. **`hasAccessFor` in GET routes**: Filtering in the handler (not SQL WHERE) means all rows are fetched then filtered in JS. For large datasets this could be slow, but with current scale (<1000 quizzes) it's fine.
5. **Role is env-var-based**: Changing admin list requires server restart. Acceptable for minimal-scope admin model.

## Open Items (tracked, not blocking)

- Admin dashboard UI — Future Phase (Blueprint §B.3: "minimal-scope, existing routes + role-check only").
- `requiredTier` re-assignment by admin — via existing POST routes (INSERT OR REPLACE), no separate endpoint needed.
- Stripe webhook tier assignment (Phase E4) — when Stripe fires `customer.subscription.updated`, update `requiredTier` on user's content if needed.

## Notes

- This plan depends on Phase 4A (`hasAccess`/`requireAccessOr403`) and Phase E1 (canonical contract).
- `hasAccessFor` is a **new function** that wraps `hasAccess` with tier logic — it does NOT replace `hasAccess`.
- The `subscriptions` table stays unchanged — `requiredTier` is on quiz rows, not subscription rows.

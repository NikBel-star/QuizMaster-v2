---
type: execution
status: completed
date: 2026-08-21
depends_on: [phase-e2-tier-role-plan]
tags: [dormant, trial, subscription, access-control, hasAccess, phase-e3]
---

# Phase E3 — Dormant Period

> **Goal**: implement the Trial → Dormant → Pro transition logic per Blueprint v4 §B.5,
> extending `hasAccess()` and `getEffectiveTier()` to include a dormant grace period
> after trial expiration.

## Context

Phase E2 added `requiredTier` and role-based access control. The current `hasAccess(userId)`
function returns `true` only for active trial (not expired) or active pro. After trial
expiration, users immediately lose access to custom content.

Blueprint v4 §B.5 specifies a **dormant grace period** (same duration as trial, default 14 days)
during which:
- Content remains accessible (locked, not deleted)
- If user activates Pro during dormant, old trial-content stays accessible
- If dormant expires without Pro, content is locked (still not deleted)

### Current State (from audit)

- **`hasAccess(userId)`** (server.js:109-119):
  - `pro` + `active` → true
  - `trial` + not expired → true
  - else → false (immediate lockout after trial)
- **`getEffectiveTier(userId)`** (server.js:76-81):
  - `pro` + `active` → `'pro'`
  - else → `'trial'` (no dormant awareness)
- **`subscriptions` table** (server.js:347-358):
  - `trial_ends_at TEXT` — trial expiration timestamp
  - No `dormant_ends_at` column
- **`TRIAL_DAYS` env var** (default 14) — controls trial duration
- **No `DORMANT_DAYS` env var** exists

## Design Decisions

### D.1 — Dormant period derivation: derived vs stored

**Decision: derive `dormant_ends_at` from `trial_ends_at + DORMANT_DAYS`** (no new column).

Justification:
- `dormant_ends_at` is always `trial_ends_at + DORMANT_DAYS * 24h` — no independent value.
- Adding a column would require migration and dual-source-of-truth.
- Derivation is trivial: `Date.parse(sub.trial_ends_at) + DORMANT_MS`.
- If `DORMANT_DAYS` changes, existing rows automatically reflect the new window (no stale data).

### D.2 — `DORMANT_DAYS` env var

**Decision: `DORMANT_DAYS=14` env var** (same default as `TRIAL_DAYS`).

Justification:
- Matches Blueprint v4 §B.5: "same duration as trial".
- Configurable via env for testing and future tuning.
- Parallel to `TRIAL_DAYS` pattern (already established).

### D.3 — `hasAccess()` dormant logic

**Decision: extend `hasAccess()` to return `true` during dormant period**.

```
hasAccess(userId):
  if no subscription → false
  if pro + active → true
  if trial + not expired → true
  if trial + expired:
    dormantEndsAt = trial_ends_at + DORMANT_MS
    if now < dormantEndsAt → true (dormant grace)
  else → false
```

This means:
- Trial active → ALLOW
- Trial expired, within dormant → ALLOW
- Dormant expired, no pro → BLOCK
- Pro active → ALLOW (always)

### D.4 — `getEffectiveTier()` dormant logic

**Decision: extend `getEffectiveTier()` to return `'trial'` during dormant**.

```
getEffectiveTier(userId):
  if no subscription → 'trial' (will be provisioned on mutation)
  if pro + active → 'pro'
  if trial + not expired → 'trial'
  if trial + expired:
    dormantEndsAt = trial_ends_at + DORMANT_MS
    if now < dormantEndsAt → 'trial' (still in grace)
  else → 'trial' (fallback)
```

This ensures content created during dormant gets `requiredTier='trial'` (not `'free'`).

### D.5 — Content preservation

**Decision: content is NEVER deleted during dormant/expired states**.

Justification:
- Blueprint v4 §B.5: "content locked (not deleted)".
- `hasAccessFor()` already handles tier-based filtering — dormant users see their content.
- `requireAccessOr403()` blocks mutations during dormant (403) — no accidental overwrites.
- Data safety: trial content remains in DB for potential re-activation.

### D.6 — `hasAccessFor()` changes

**Decision: no changes needed** — `hasAccessFor()` calls `hasAccess(userId)` which now includes dormant logic.

```js
async function hasAccessFor(userId, quiz) {
  const role = getRole(userId);
  if (role === 'admin') return true;
  if (quiz?.requiredTier === 'free') return true;
  if (!userId) return false;
  return hasAccess(userId); // now includes dormant grace
}
```

The dormant logic is encapsulated in `hasAccess()` — `hasAccessFor()` automatically benefits.

---

## Unit E3.1 — `DORMANT_DAYS` Env Var + Constants

**Goal**: `DORMANT_DAYS` env var; `DORMANT_MS` constant; documentation.

### Changes

- [ ] **E3.1.1** `server.js` — add env var loading (parallel to `TRIAL_DAYS`):
  ```js
  const DORMANT_DAYS = Number.isFinite(Number(process.env.DORMANT_DAYS)) && Number(process.env.DORMANT_DAYS) > 0
    ? Number(process.env.DORMANT_DAYS)
    : 14;
  const DORMANT_MS = DORMANT_DAYS * 24 * 60 * 60 * 1000;
  ```
  Place after `TRIAL_MS` constant (line ~60).

- [ ] **E3.1.2** `.env.example` — add `DORMANT_DAYS=14` with documentation.

- [ ] **E3.1.3** `AGENTS.md` — document dormant period concept and env var.

**Verification**: `pnpm build && pnpm lint`; env var loaded correctly.

**Blast radius**: `server.js` (new constants), `.env.example`, `AGENTS.md`.

---

## Unit E3.2 — `hasAccess()` Dormant Extension

**Goal**: `hasAccess()` returns `true` during dormant period after trial expiration.

### Changes

- [ ] **E3.2.1** `server.js` — extend `hasAccess()`:
  ```js
  async function hasAccess(userId) {
    if (!userId) return false;
    const sub = await getSubscription(userId);
    if (!sub) return false;
    if (sub.status === 'active' && sub.plan === 'pro') return true;
    if (sub.status === 'trial') {
      if (!sub.trial_ends_at || Date.parse(sub.trial_ends_at) > Date.now()) {
        return true; // trial active
      }
      // Trial expired — check dormant grace period
      const dormantEndsAt = Date.parse(sub.trial_ends_at) + DORMANT_MS;
      if (Date.now() < dormantEndsAt) {
        return true; // dormant grace
      }
    }
    // past_due / canceled / inactive / dormant expired → no access
    return false;
  }
  ```

- [ ] **E3.2.2** `server.js` — add helper `isInDormantPeriod(sub)`:
  ```js
  function isInDormantPeriod(sub) {
    if (!sub || sub.status !== 'trial' || !sub.trial_ends_at) return false;
    const trialEnd = Date.parse(sub.trial_ends_at);
    if (trialEnd > Date.now()) return false; // trial still active
    const dormantEnd = trialEnd + DORMANT_MS;
    return Date.now() < dormantEnd;
  }
  ```
  This helper is used by `hasAccess()` and can be reused by future admin dashboard.

**Verification**: `pnpm build && pnpm lint && pnpm test`; manual test — user with expired trial still sees custom content during dormant.

**Blast radius**: `server.js` (hasAccess function + new helper).

---

## Unit E3.3 — `getEffectiveTier()` Dormant Extension

**Goal**: `getEffectiveTier()` returns `'trial'` during dormant period.

### Changes

- [ ] **E3.3.1** `server.js` — extend `getEffectiveTier()`:
  ```js
  async function getEffectiveTier(userId) {
    const sub = await getSubscription(userId);
    if (!sub) return 'trial';
    if (sub.plan === 'pro' && sub.status === 'active') return 'pro';
    if (sub.status === 'trial') {
      if (!sub.trial_ends_at || Date.parse(sub.trial_ends_at) > Date.now()) {
        return 'trial'; // trial active
      }
      // Trial expired — check dormant grace period
      if (isInDormantPeriod(sub)) {
        return 'trial'; // dormant grace
      }
    }
    return 'trial'; // fallback (expired/dormant-expired/canceled)
  }
  ```

- [ ] **E3.3.2** Update comment block above `getEffectiveTier()` to document dormant logic.

**Verification**: `pnpm build && pnpm lint && pnpm test`; content created during dormant gets `requiredTier='trial'`.

**Blast radius**: `server.js` (getEffectiveTier function).

---

## Unit E3.4 — `requireAccessOr403()` Dormant Behavior

**Goal**: `requireAccessOr403()` returns 403 during dormant (mutations blocked, reads allowed).

### Changes

- [ ] **E3.4.1** `server.js` — no code change needed. Current logic:
  ```js
  async function requireAccessOr403(req, res) {
    // ... auth check ...
    await provisionTrialIfNeeded(userId);
    if (!(await hasAccess(userId))) {
      res.status(403).json({ error: 'Pro subscription required', requiredPlan: 'pro' });
      return null;
    }
    return { userId, role };
  }
  ```
  Since `hasAccess()` now returns `true` during dormant, `requireAccessOr403()` will also return `true` during dormant — allowing mutations.

  **Wait — this is wrong.** During dormant, users should NOT be able to create/edit content (only read). The current `hasAccess()` extension would allow mutations during dormant.

  **Corrected approach**: `requireAccessOr403()` should use a stricter check than `hasAccess()`:
  ```js
  async function requireAccessOr403(req, res) {
    // ... auth check ...
    const role = getRole(userId);
    if (role === 'admin') return { userId, role };
    await provisionTrialIfNeeded(userId);
    const sub = await getSubscription(userId);
    const isDormant = isInDormantPeriod(sub);
    if (isDormant) {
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

  This ensures:
  - **GET routes** (use `hasAccessFor()` → `hasAccess()`): dormant users CAN read content
  - **Mutation routes** (use `requireAccessOr403()`): dormant users CANNOT create/edit content

**Verification**: `pnpm build && pnpm lint && pnpm test`; dormant user gets 403 on POST/DELETE but can read via GET.

**Blast radius**: `server.js` (requireAccessOr403 function).

---

## Unit E3.5 — Test Coverage

**Goal**: unit tests for dormant period logic.

### Changes

- [ ] **E3.5.1** `src/lib/schema.test.js` — no changes needed (dormant logic is server-side only).

- [ ] **E3.5.2** Add integration test (manual or script):
  ```bash
  # Create trial user, wait for trial to expire, verify:
  # 1. GET /api/questions returns custom content (dormant grace)
  # 2. POST /api/questions returns 403 (mutation blocked)
  # 3. After dormant expires, GET returns only builtin/free content
  ```

- [ ] **E3.5.3** Document test scenarios in plan doc (see Verification Plan below).

**Verification**: manual test with time manipulation (set `TRIAL_DAYS=0` for quick testing).

**Blast radius**: documentation only.

---

## Verification Plan (post-all-units)

```bash
# Full build + lint + test
pnpm build && pnpm lint && pnpm test

# Typecheck
pnpm typecheck
```

### Dormant Period Smoke Test

```bash
# Start server with short trial/dormant for testing
TRIAL_DAYS=0 DORMANT_DAYS=1 DB_PATH=/tmp/qm-e3.sqlite PORT=3960 node server.js &

# 1. Create trial user (auto-provisioned on first mutation)
TOKEN=<clerk-session-token>
curl -s -X POST http://127.0.0.1:3960/api/questions \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"id":"trial-1","type":"mcq","domainSlug":"javascript","level":"beginner","categorySlug":"variables","source":"custom","question":{"en":"q","ka":"q","ru":"q"},"options":{"en":["a","b"],"ka":["a","b"],"ru":["a","b"]},"correctIndex":0,"explanation":{"en":"e","ka":"e","ru":"e"}}'
# → 200 (trial active)

# 2. Wait for trial to expire (TRIAL_DAYS=0 → immediate)
sleep 2

# 3. GET should still return content (dormant grace)
curl -s 'http://127.0.0.1:3960/api/questions?source=custom' \
  | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{const a=JSON.parse(d);console.log('dormant reads:',a.length)})"

# 4. POST should return 403 (mutation blocked during dormant)
curl -s -X POST http://127.0.0.1:3960/api/questions \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"id":"trial-2","type":"mcq","domainSlug":"javascript","level":"beginner","categorySlug":"variables","source":"custom","question":{"en":"q","ka":"q","ru":"q"},"options":{"en":["a","b"],"ka":["a","b"],"ru":["a","b"]},"correctIndex":0,"explanation":{"en":"e","ka":"e","ru":"e"}}'
# → 403 Pro subscription required to create content

# 5. After dormant expires (DORMANT_DAYS=1 → 24h, but we can check DB)
sleep 2
sqlite3 /tmp/qm-e3.sqlite "SELECT user_id, status, trial_ends_at FROM subscriptions"
```

### Pro Activation During Dormant

```bash
# Simulate pro activation during dormant period
# (In real app, this would be Stripe webhook)
sqlite3 /tmp/qm-e3.sqlite "UPDATE subscriptions SET plan='pro', status='active' WHERE user_id='test-user'"

# Verify content is still accessible
curl -s 'http://127.0.0.1:3960/api/questions?source=custom' \
  | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{const a=JSON.parse(d);console.log('pro reads:',a.length)})"

# Verify mutations are now allowed
curl -s -X POST http://127.0.0.1:3960/api/questions \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"id":"pro-1","type":"mcq","domainSlug":"javascript","level":"beginner","categorySlug":"variables","source":"custom","question":{"en":"q","ka":"q","ru":"q"},"options":{"en":["a","b"],"ka":["a","b"],"ru":["a","b"]},"correctIndex":0,"explanation":{"en":"e","ka":"e","ru":"e"}}'
# → 200 (pro active)
```

---

## Risks / Tradeoffs

1. **`requireAccessOr403()` stricter check**: Dormant users can read but not write. This is intentional (Blueprint §B.5: "content locked, not deleted") but may surprise users who expect full access during dormant.
2. **`isInDormantPeriod()` helper**: New function, but lightweight (string comparison + addition). No performance concern.
3. **No `dormant_ends_at` column**: Derived from `trial_ends_at + DORMANT_MS`. If `DORMANT_DAYS` changes retroactively, existing dormant windows shift. Acceptable for minimal-scope implementation.
4. **Time manipulation for testing**: `TRIAL_DAYS=0` + `DORMANT_DAYS=1` allows quick manual testing. Production values are 14+14.
5. **Content preservation**: Dormant/expired users' content stays in DB indefinitely. Future Phase may add cleanup (admin dashboard or cron).

## Open Items (tracked, not blocking)

- Admin dashboard UI to view dormant users — Future Phase.
- Stripe webhook to update `status` from `'trial'` to `'active'` on pro activation — Phase E4.
- Content cleanup for abandoned accounts — Future Phase (requires admin dashboard).

## Notes

- This plan depends on Phase E2 (`hasAccess`, `getEffectiveTier`, `hasAccessFor`).
- `isInDormantPeriod()` is a pure helper (no side effects, no DB writes).
- The dormant period is a **grace window**, not a new status — `subscriptions.status` stays `'trial'` during dormant.
- `hasAccessFor()` needs NO changes — dormant logic is encapsulated in `hasAccess()`.

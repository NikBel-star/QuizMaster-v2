---
type: execution
status: completed
date: 2026-08-19
validated_by: build-agent
depends_on: [phase-02-complete, agents-sync]
tags: [auth, clerk, express, backend, frontend, phase-3]
---

# QuizMaster V2 — Phase 3 Plan: Clerk Auth

Goal: add login/auth (Clerk) to the existing Vite SPA + Express backend with
the least change, following the locked Blueprint decisions (plain Clerk, no
Next.js-only components, `hasAccess(plan)` seam preserved for Phase 4).

This plan is a partner document to `plan-docs/subscriptions-stripe-plan.md`
(Phase A here = its Phase A). Production/billing host decided separately
(production-launch-plan Phase 3) — auth does not depend on host choice.

## Current state (verified live on 2026-08-19)

- Frontend: React 18 + Vite 6 SPA. No auth layer anywhere. `src/main.jsx` is the
  only entry (`main.jsx` -> `App.jsx`), and `src/App.jsx` renders providers:
  `QueryClientProvider` -> `LanguageProvider` -> `Router` -> `MainApp` (routes).
- Backend: single `server.js` (Express, Node-18 ESM). Routing order is:
  `dotenv` -> express -> `cors()` -> `express.json()` -> `compression()` ->
  `/api/*` routes -> `/health` -> `express.static(dist/)` -> SPA fallback
  (non-`/api` GET -> `index.html`).
- `src/api/` (post Phase 2b): `client/httpClient.js` (`request()` JSON wrapper),
  `quiz.js`, `history.js`, `categories.js`. `src/lib` = data + pure helpers +
  composition; `server.js` imports `src/lib/*` via relative `.js` paths (plain
  Node ESM — no `@/` alias resolver).
- All `/api/*` mutations already fail-safe: local-first (`localStorage`) write,
  remote sync best-effort with try/catch fallback. A 401 on a protected route is
  non-fatal by design.
- Peer/known: `@clerk/clerk-react` and `@clerk/express` are **not** installed yet.

## Prior Decisions Consulted

- Blueprint (`.agents/skills/opencode/SKILL.md`, locked): Auth = **plain Clerk**
  (`@clerk/clerk-react` + Express session middleware), custom paywall UI later,
  gated behind a single `hasAccess(plan)` helper (Phase 4). Phase 3 = Clerk
  Provider in SPA + Express session verification middleware. (source: skill file)
- subscriptions-stripe-plan Phase A: (1) `<ClerkProvider>` + `<SignedIn>`/
  `<SignedOut>`/guard on client; (2) verify Clerk session on server `/api/*`;
  (3) keep existing tables unchanged where possible.
- CVE-2026-34076: SSRF in `@clerk/backend`'s opt-in `clerkFrontendApiProxy` —
  **do not enable** that opt-in; use Clerk's standard CDN-loaded frontend API.
- Node: Clerk Core 2 SDKs require **Node >= 18.17.0**. Bump `engines.node` to
  `">=18.17.0"` (refinement of today's `">=18"`, not a breaking change).

## Locked decisions for this phase

1. **History user_id (owner decided — Option i):** add `user_id` column now, in
   Phase A. History endpoints become fully user-scoped via `req.auth.userId`.
   No half-finished auth state (login required but rows un-scoped).
2. **Route protection:** every read-only endpoint stays PUBLIC (builtin data +
   local-first fallback). Every mutation (POST/DELETE) + history requires auth.
   This is orthogonal to the deferred "pro-access" scope (plan-subscription
   check comes in Phase 4 via `hasAccess(plan)`).
3. **Client guard:** `/history` redirects logged-out users to sign-in (or shows
   a sign-in prompt). No new protected routes beyond that in this phase.
4. **Middleware placement:** global `clerkMiddleware()` (auth-optional,
   populates `req.auth`), `requireAuth()` applied per-route on protected routes
   only. Static + SPA fallback remain public.
5. **No table changes except `quiz_history.user_id`** (Option i). Categories /
   custom questions stay shared-store; per-user content scoping is deferred to
   Phase 4 with subscriptions.
6. **Cycle rule preserved:** `src/api/auth.js` depends only on leaf-lib /
   `httpClient`; nothing in `src/lib` depends on `auth.js`; `server.js` uses the
   Clerk package directly (package-name import — fine in Node ESM; relative
   `./` rule applies only to local file imports).

## 1. Route-protection inventory (server.js, 11 `/api/*` + `/health`)

| Endpoint | Method | Auth | Notes |
|---|---|---|---|
| `/health` | GET | PUBLIC | liveness probe |
| `/api/questions` | GET | PUBLIC | builtin + local-first fallback |
| `/api/questions` | POST | AUTH | custom write — anti-spam |
| `/api/questions/:id` | DELETE | AUTH | |
| `/api/fill-blank-questions` | GET | PUBLIC | builtin + local-first |
| `/api/fill-blank-questions` | POST | AUTH | custom write |
| `/api/fill-blank-questions/:id` | DELETE | AUTH | |
| `/api/categories` | GET | PUBLIC | builtin seed + `fallbackCategories` |
| `/api/categories` | POST | AUTH | custom write |
| `/api/categories/:slug` | DELETE | AUTH | |
| `/api/history` | GET | AUTH + user-scoped | `WHERE user_id = req.auth.userId` |
| `/api/history` | POST | AUTH + user-scoped | store `req.auth.userId` |

## 2. History schema change (Option i)

- Migration follows the existing idempotent pattern in `server.js`
  (`ensureColumn(name, definition)`):
  `ensureColumn('quiz_history', 'user_id', "user_id TEXT DEFAULT ''")`.
- GET: `SELECT * FROM quiz_history WHERE user_id = ? ORDER BY date DESC LIMIT 50`
  with `req.auth.userId`.
- POST: insert `…, user_id) VALUES (…, ?)` with `req.auth.userId`.
- Legacy rows (`user_id = ''`) become invisible to users going forward. Owner
  accepted this; optionally a data-fix/backfill is OUT of scope for Phase A.

## 3. Dependencies

| Package | Version (2026-08) | Where |
|---|---|---|
| `@clerk/clerk-react` | `^5.61.3` (Core 2; React 18+, Node >=18.17) | SPA |
| `@clerk/express` | `^2.1.41` (brings `@clerk/backend`) | server.js |

- Env vars (add `.env.example` placeholders; NEVER commit real secrets):
  - `VITE_CLERK_PUBLISHABLE_KEY` (client — Vite exposes only `VITE_*`)
  - `CLERK_PUBLISHABLE_KEY` (reference only)
  - `CLERK_SECRET_KEY` (server-side, via dotenv)
- `package.json`: add the 2 deps; set `"engines": { "node": ">=18.17.0", "pnpm": ">=9" }`.

## 4. Middleware placement (server.js order)

```
dotenv -> express -> cors() -> express.json() -> compression()
  -> [NEW] app.use(clerkMiddleware())        # auth-optional, populates req.auth
  -> /api/* routes                           # requireAuth() on AUTH rows only
  -> /health                                 # public
  -> express.static(dist/)
  -> SPA fallback (non-/api GET -> index.html)
```

- `clerkMiddleware()` global; it does not 401 — it reads a session if present.
- `requireAuth()` used per-route for POST/DELETE + history rows (returns 401
  when unauthenticated).
- Static/SPA fallback untouched (anonymous browsing stays).

## 5. `src/api/auth.js` scope (client session helpers)

Non-hook module so it stays framework-agnostic (plain Clerk, httpClient seam):

- `getAuthToken()` / `setAuthToken(token | null)` — in-memory JWT cache. The
  React layer supplies the token (e.g. `useAuth().getToken()` result) via a
  small bridge hook/component; isolated from React.
- `isSignedIn()` — boolean helper for components (guard, Header).
- `signOut()` — thin wrapper around Clerk sign-out (keeps a single seam).
- `httpClient.request()` — when a token exists, attach
  `Authorization: Bearer <token>`.

Clerk's React hooks (`useAuth`, `useUser`, `<SignedIn>/<SignedOut>`,
`<ClerkProvider>`) are consumed directly from `@clerk/clerk-react` in
components — not wrapped in `auth.js`.

## 6. Blast radius

| File | Change |
|---|---|
| `src/main.jsx` | wrap app in `<ClerkProvider>` (outermost) |
| `src/api/auth.js` | NEW — token store + helpers |
| `src/api/client/httpClient.js` | conditional `Authorization` header |
| `src/components/layout/Header.jsx` | `<SignedIn>` UserButton / `<SignedOut>` SignInButton (or sign-in link) |
| `src/App.jsx` | (optional) small `RequireAuth` wrapper for `/history` |
| `src/pages/History.jsx` | read via existing `getQuizHistory()`; guard handles 401/local fallback |
| `server.js` | `clerkMiddleware()` + `requireAuth()`; `quiz_history.user_id` column + scoped handlers |
| `.env.example` | 3 placeholder vars |
| `package.json` | 2 deps + `engines.node` tighten |
| `vite.config.js` | NO change (no frontend-API proxy; CDN path) |
| `src/lib/*` | NO change (local-first fallback intact) |

## 7. Verification

- `pnpm install` (new deps resolve)
- `pnpm build`
- `pnpm lint`
- Server smoke on a fresh temp DB (`DB_PATH=/tmp/… PORT=399x node server.js`):
  - `/health` -> 200
  - PUBLIC GETs (`/api/questions?source=builtin`, `/api/categories`) -> 200
  - PROTECTED endpoints without a token -> `401` (e.g. `POST /api/questions`)
  - history: unauth GET/POST -> 401; (with a real `CLERK_SECRET_KEY` + a
    user/session token, scoped rows verified)
- Manual SPA walk: anonymous view works; sign-in flow; `/history` guard; saved
  history only visible to its owner.

## Implementation deltas (executed 2026-08-19)

- **Clerk Core 3** (not Core 2): installed `@clerk/react@6.14.4` (replaces the
  deprecated `@clerk/clerk-react` Core 2 SDK) + `@clerk/express@2.1.59`
  (bundles `@clerk/backend@3`, `engines.node >=20.9.0`).
- `engines.node` bumped to `>=20.9.0` (Core 3 requirement; local node v22 OK).
- Core 3 API surface: `<SignedIn>/<SignedOut>` → `<Show when="signed-in|signed-out">`;
  `req.auth` object access → `getAuth(req)`.
- **Runtime-optional Clerk:** `server.js` mounts `clerkMiddleware()` only when
  `CLERK_SECRET_KEY` is set; without keys the AUTH endpoints respond 401 via a
  local fallback guard (`requireAuthOrReject`), preserving the app's
  anonymous/local-first mode (no hard 500s).
- Client: `main.jsx` wraps in `<ClerkProvider>` only when a publishable key is
  configured; `AuthBridge` syncs the active session JWT into `src/api/auth.js`
  (token store consumed by `httpClient.js`).

## Out of scope (later phases)

- Pro-access gating (`hasAccess(plan)`) — Phase 4 (Stripe/subscriptions).
- Per-user scoping of custom questions/categories — Phase 4 decision.
- Clerk Billing components — Blueprint: custom paywall UI on Vite.

## Open notes

- `plan-docs/production-launch-plan.md` checkbox refresh for Phase 1-2 kept
  local (file is untracked; AGENTS.md sync already committed as `4ddf983`).
- `engines.node` tightening needs to be reflected in AGENTS.md §1 if we commit it
  (documentation must follow the code).
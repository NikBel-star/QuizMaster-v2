# QuizMaster V2 — Shared Architecture Blueprint (v2, locked)

Durable shared reference for future agents. This records the confirmed
architecture decisions and phased roadmap agreed with the project owner before
implementation. Read alongside `AGENTS.md` (onboarding) and
`plan-docs/{production-launch-plan,subscriptions-stripe-plan}.md`.

## Locked architecture decisions (do NOT relitigate without the owner)

| Decision | Choice | Rationale |
|---|---|---|
| Language | JS/JSX (no TS) | Stays as-is; deploy-neutral; TS migration is out of scope for now |
| Database | **SQLite is permanent** (no Postgres/Supabase migration) | Lightweight, embeddable; portable to mobile (React Native / Capacitor) / sync-adapter. This removes Supabase's core argument |
| Auth | **Plain Clerk** (@clerk/clerk-react + Express session middleware) + **custom paywall UI** | Clerk Billing's native components (`PricingTable`, `has()`) are Next.js-only; on a Vite SPA you build the paywall yourself. Gate behind a single `hasAccess(plan)` helper so a future switch to Clerk Billing stays one-file |
| Payments | **Stripe Checkout + Customer Portal + webhooks** + a `subscriptions` table (Clerk user_id ↔ Stripe customer) | Most portable; syncs via Stripe webhook in `server.js` |
| Next.js migration | **Design principle only, NOT a planned phase** | Big rewrite (React Router→App Router, Express→Route Handlers, Vite→Turbopack). Keep `src/api/client/httpClient.js` as the framework-coupling seam |
| Production server | Single Express process serves built `dist/` + API (see production-launch-plan) | Vite dev proxy does not exist in production |

## Phase Map (owner-approved order)

| Phase | Name | Actions |
|---|---|---|
| Phase 0 | Tooling consistency | Generate `pnpm-lock.yaml`, delete `package-lock.json`, pin `engines.node`/`pnpm` (+ optional `packageManager`/`.nvmrc`) |
| Phase 1 | Server/build unification | `server.js` serves `dist/` + SPA fallback + `/health`; `DB_PATH` env for dev/prod/mobile portability (NOT a Postgres seam) |
| Phase 2 | Repo hygiene + `src/api/` (Option A: full refactor) | gitignore `database.sqlite` + self-seed; move `PageNotFound.jsx` lib→pages; move all `/api/*` fetches into `src/api/{client/httpClient.js, quiz.js, history.js, auth.js, subscriptions.js}` |
| Phase 3 | Auth (Clerk) | `<ClerkProvider>` in SPA + Express session verification middleware |
| Phase 4 | Billing | Stripe Checkout + webhooks + `subscriptions` table + `hasAccess(plan)` helper |
| Phase 5 | Governance closeout | Document lint/typecheck scope; update `.agents/skills` |
| Future (out of scope) | TS + Next.js | Principle only — httpClient seam |

## Deferred (non-blocking, needed before Phase 2–3 / 4)
- "Pro" access scope (editor? custom question storage? history?) — needed before Phase 4.
- Production/billing host (public HTTPS + webhook endpoint) — prerequisite for Phase 4/webhooks; provider decision from production-launch-plan Phase 3.

## Why NOT Supabase for auth/DB
Supabase's main value was hosted Postgres + Auth together. With SQLite kept
permanent, that argument disappears; Clerk alone covers auth with less change.

## Gotchas
- `pnpm typecheck` (`tsc -p ./jsconfig.json`, `checkJs:false`) is NOT real type checking.
- `src/lib` is excluded from eslint and the jsconfig include — lint/typecheck won't cover it.
- `src/api` and `src/utils` were empty/stub; Option A refactor fills `src/api`.
- Backend must run on `127.0.0.1:3001` in dev (Vite proxy `/api` -> it).
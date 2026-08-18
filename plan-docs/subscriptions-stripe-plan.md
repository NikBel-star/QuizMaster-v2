# QuizMaster V2 — Subscriptions & Stripe Plan

Goal: add paid subscriptions (Stripe) with minimal code changes, using a
third-party auth provider (Clerk or Supabase) so the existing code stays small.
This plan complements `production-launch-plan.md` (deployment/DB seams) and
should not be executed until production hosting is decided, since billing needs
a public HTTPS URL + webhooks.

## Current state (verified)

- Frontend: React 18 + Vite 6 SPA (`src/`), TanStack Query, React Router.
- Backend: Express in `server.js`, SQLite. No auth layer exists anywhere.
- Stripe SDK packages (`@stripe/react-stripe-js`, `@stripe/stripe-js`) are
  installed but **not used** in code; only a `stripe-vendor` chunk exists in
  `vite.config.js`.
- App is a Vite SPA + Express, **not** Next.js — the popular Next.js-only SaaS
  starters (Clerk Billing components, Next App Router middleware) do not drop
  in directly.
- All frontend data flows through relative `/api/*` fetches; production will
  serve the built frontend + API from one Express process (see
  `production-launch-plan.md`).

## Recommended approach (lowest-code-change, backend-native)

Because this is a Vite SPA + Express + SQLite stack, use:

- **Auth:** Clerk (`@clerk/clerk-react` on the SPA + `@clerk/backend`/
  `@clerk/express` on `server.js`). Prebuilt sign-in/sign-up UI, works without
  a DB migration, and coexists with the existing SQLite data model.
- **Payments:** Stripe Checkout (hosted page) + a `webhooks/stripe` route in
  `server.js` + a small `subscriptions` table. A single cancel/upgrade path via
  the Stripe Customer Portal.

Rationale vs alternatives (researched 2026):
- **Clerk Billing** (plan/feature entitlements on the session token, no table,
  no webhooks) is the absolute minimum-code option, but its polished
  `PricingTable`/`Paywall`/`has()` components target Next.js. On a Vite SPA you
  can still check session claims server-side but must build the paywall UI.
- **Supabase** (hosted Postgres + Auth + Edge Functions) is a strong choice if
  the project later migrates the SQLite data to Postgres via the `DB_PATH` seam
  in `production-launch-plan.md`; it is more change than Clerk for this repo
  today.
- Decision rule: if just "log in + pay" → Clerk + Stripe Checkout. If data
  should move to a hosted relational DB soon → Supabase (auth + DB together).

## Phase A — Auth (Clerk)

1. Add `@clerk/clerk-react` to the SPA; wrap the app in `<ClerkProvider>`.
   Protect routes client-side with `<SignedIn>` / `<SignedOut>` or a guard.
2. Add `@clerk/backend` (or `@clerk/express`) to `server.js`; verify the Clerk
   session for authenticated `/api/*` routes.
3. Store Clerk user/session mapping with node_categories/quiz data as needed;
   keep existing tables unchanged where possible.

## Phase B — Stripe subscription

1. `pnpm i stripe`; init a Stripe client in a new `server` lib module using
   `STRIPE_SECRET_KEY`.
2. `POST /api/subscriptions/checkout` — create a Stripe Customer (idempotent per
   Clerk user id) + Checkout Session with the selected `priceId`, return
   `session.url`.
3. `POST /api/subscriptions/portal` — open the Stripe Customer Portal for
   self-service cancel/upgrade.
4. `POST /api/webhooks/stripe` (raw body) — verify `Stripe-Signature` with
   `STRIPE_WEBHOOK_SECRET`; handle `checkout.session.completed`,
   `customer.subscription.created|updated|deleted`,
   `invoice.payment_succeeded|failed`; upsert the `subscriptions` row.
5. Add a `subscriptions` table via the existing SQLite migration pattern used in
   `server.js` (`CREATE TABLE IF NOT EXISTS` + idempotent seed).
6. Gate paid content/filtering by checking the user's subscription status (e.g.
   server-side check on the relevant `/api` routes, plus optional UI gating).

## Env vars (never commit secrets)

- `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`
- `STRIPE_SECRET_KEY` (`sk_test_`/`sk_live_`), `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (`pk_`)
- `STRIPE_WEBHOOK_SECRET` (`whsec_`)
- `VITE_PUBLIC_APP_URL`/`CLIENT_ORIGIN` for redirect URLs and CORS

## Local webhook testing

```bash
# Stripe CLI (signature-verified, forwards to the local backend)
stripe listen --forward-to http://127.0.0.1:3001/api/webhooks/stripe
```

## Open decisions

- Auth provider: Clerk (recommended, minimal change) vs Supabase (if Postgres
  migration is planned).
- Whether "pro" access gates the editor, custom question storage, or quiz
  history — decide before building the gate.
- Billing host must be decided first (see `production-launch-plan.md` Phase 3),
  because Stripe + auth webhooks need a public URL.
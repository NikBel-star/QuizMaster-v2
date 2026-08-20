Audit complete. All conclusions below are grounded in the live codebase (verified paths inline) and current platform facts (web-verified July–Aug 2026). Nothing was modified.
QuizMaster V2 — Architecture & SaaS Readiness Audit
Executive Summary
QuizMaster V2 is already further along than its AGENTS.md/README suggest: Clerk auth is partially wired end-to-end (Phase 3, committed 98bc02f), the backend is SQLite-backed with self-seeding default quizzes, and every data layer follows a deliberate local-first fail-safe pattern (write to localStorage, sync to API best-effort). What does not exist yet: any per-user ownership model for custom content, any subscription/entitlement code, any Stripe wiring, and any production hosting decision.
- Sound parts to preserve: single-process Express serving static + API (server.js), SQLite with idempotent seed (initializeDB()), the src/api/* fetch layer, the Client Bearer token seam (src/api/auth.js + httpClient.js), and the already user-scoped quiz_history.
- Key architectural gap: custom_questions, fill_blank_questions, and categories are a shared global store (no user_id in table or queries) — this is the single biggest obstacle to the planned business model.
- Recommendation: keep the existing stack (Express + SQLite + Clerk + Stripe Checkout) on a Render web service + persistent disk. Do not jump to Postgres or a hosted auth DB in the MVP.
1. Project Overview
Question	Answer	Evidence
Framework/runtime	React 19 SPA (React Router v7) + Vite 8 + Express 5 + Node ≥20.9	package.json:7-9,74-79; src/App.jsx:7
Frontend architecture	SPA, src/main.jsx → App.jsx; routes /, /quiz, /results, /history, /editor, /settings	src/App.jsx:33-47
Backend architecture	Single server.js Express process; serves /api/* + built dist/ + SPA fallback	server.js:16-19,486-491
Database	Yes — SQLite (sqlite/sqlite3) at database.sqlite (gitignored, self-seeding)	server.js:181-249; .gitignore:35
Default quiz storage	Static arrays in src/lib/quizData.js (defaultQuestions), src/lib/fillBlankData.js (fillBlankQuestions); also re-seeded into SQLite as source='builtin' rows	server.js:102-158 (seedBuiltInQuestions)
Nodes	localStorage-only (quiz_nodes_v1, quiz_active_node_v1); node = a slug filter on DB rows; no DB table	src/lib/quizNodes.js:1-2,118-134; server.js normalizeNodeSlug
Categories	Dual: localStorage (quiz_categories_v1) + SQLite categories table (shared, source builtin/custom)	src/api/categories.js:6,29-45; server.js:231-238
Quiz/question data model	MCQ (question/options/correctIndex/explanation, all tri-lingual {en,ka,ru}) + fill-blank (template/answers/wordBank); validated tri-lingual, uniform difficulty per batch, category constrained to node's allowed set	src/lib/questionValidation.js:119-171; src/lib/quizData.js:6-20; server.js:57-82
History	SQLite quiz_history, user-scoped via user_id (only user-scoped entity)	server.js:441-474; ensureColumn at server.js:245
User/account concept	Clerk session userId only; no app users table, no local accounts	server.js:26-35; src/api/auth.js
API/backend layer	Yes — full REST: /api/questions, /api/fill-blank-questions, /api/categories, /api/history, /health	server.js:251-483
Auth mechanism	Clerk, partially deployed — backend clerkMiddleware() (optional at runtime), requireAuthOrReject on all mutations + history; frontend ClerkProvider + AuthBridge + Authorization: Bearer	server.js:11,26-35,282,339,366,401,431,441,451; src/main.jsx:36-44; src/api/client/httpClient.js:16-19
Notable orphan: src/pages/FillBlankQuiz.jsx is not routed anywhere (grep: only self-reference) — duplicate legacy quiz page.
2. Current Product Model
Guest (no registration) — fully working today
- Runs default quizzes (builtin MCQ + fill-blank) — src/pages/Home.jsx → /quiz.
- Sees results — src/pages/Results.jsx.
- Cannot view /history (client route guarded → redirect to sign-in; API returns 401 in anonymous mode) — src/App.jsx:22-29; server.js:441-444.
- Guest quiz result is silently dropped on the server when unauthenticated: Quiz.jsx:102 calls saveQuizResult → src/api/history.js:15-23 catches the 401 and discards. Design flaw to call out — a guest completing a quiz loses the result with no fallback.
- Can create custom questions/categories/nodes: all Editor/Settings pages are unguarded; writes are local-first so they "work" in the browser, but the server rejects the remote sync (401) — src/api/quiz.js:101-131, src/pages/Editor.jsx, src/pages/SettingsPage.jsx.
Registered user vs. planned model
The planned funnel (Guest → Default quizzes → Registration → Trial/Free → Custom content → Subscription → Pro) maps reasonably onto the existing architecture, with one critical mismatch:
Model stage	Existing support
Guest + default quizzes	✅ Fully works
Guest → Register (Clerk)	✅ Already wired
Custom questions/categories/nodes	⚠️ UI exists, but data is not user-owned — shared global SQLite tables. Any authenticated user sees every other user's source='custom' rows (src/api/quiz.js:81-82 fetches all custom rows for a node; server.js:339-373 writes with no user_id)
History per user	✅ Correctly scoped (server.js:444,467)
Trial / Free / Pro gating	❌ Nothing exists (hasAccess, isPro, isTrial — zero matches in repo)
3. Data Persistence Audit
Storage inventory
- Static files: default questions (src/lib/quizData.js), default fill-blank (src/lib/fillBlankData.js), one example custom question (src/lib/customQuestions.json — never read by app code).
- SQLite (database.sqlite, gitignored, self-seeding, DB_PATH-overridable): tables custom_questions, fill_blank_questions, quiz_history, categories — server.js:187-238.
- localStorage: quiz_nodes_v1, quiz_active_node_v1 (src/lib/quizNodes.js:1-2), quiz_categories_v1 (src/api/categories.js:6), quiz_custom_questions_v1, quiz_custom_fill_blank_v1 (src/api/quiz.js:5-6), quiz_auth_token_v1 (src/api/auth.js:7), app-theme (src/lib/useTheme.js:64), quiz_lang (src/lib/i18n.jsx:219).
- sessionStorage / IndexedDB / JSON-file persistence: none (grep confirmed).
Table
Data	Current storage	Persistent?	User-specific?	Needs DB?
Default quizzes	Static arrays in src/lib/quizData.js/fillBlankData.js + seeded SQLite rows (source='builtin')	Yes (DB)	No	Already in DB
Custom quizzes	localStorage first + shared SQLite (custom_questions, fill_blank_questions)	Yes	❌ No (user_id missing)	Yes — must add ownership
Categories	localStorage + shared SQLite categories	Yes	❌ No	Yes — must add ownership
Nodes/Domains	localStorage only	Yes (per browser)	No (per browser, not per account)	Optional; node is already just a slug column on question/category rows
Quiz history	SQLite quiz_history.user_id	Yes	✅ Yes	Yes (done)
Subscription status	None	—	—	Yes (new table)
4. Clerk Requirement
Do we already have it?
Mostly. Installed: @clerk/react@6.14.4 (Core 3) + @clerk/express@2.1.59 — package.json:29-30. Wired: frontend Provider + token bridge (src/main.jsx), token store + Bearer attachment (src/api/auth.js, httpClient.js), backend session verification + per-route guards (server.js:26-35), sign-in/out UI (src/components/layout/Header.jsx:65-78), protected /history route (src/App.jsx:22-29).
Minimum Clerk surface actually needed
Required
- Sign up / sign in (prebuilt UI) — already in (Header.jsx, modal SignInButton).
- User identity / user ID — req.auth.userId / getAuth(req) on the backend — already in.
- Session + JWT bridging to API calls — already in (AuthBridge, httpClient).
- Clerk user metadata for plan — only if you choose Clerk as the entitlement source-of-truth (see §5 — we recommend not doing that).
- Optional: remove the sign-in redirect for guests if you want Guest to keep anonymous access to /history-free flows (guard currently hard-redirects /history → sign-in: src/App.jsx:25).
Not required
- Clerk Billing / PricingTable / Paywall components (Next.js-oriented; plan doc explicitly rules them out) — plan-docs/subscriptions-stripe-plan.md:37-38.
- Clerk Organizations, permission systems, instance metadata, webhooks — none of the product model needs them.
- Clerk session data in your DB — Clerk is the single source of truth for identity.
Minimal Clerk integration: everything in Phase 3 already is the minimum. The only new Clerk surface for billing is one server-side lookup of the user's subscription from your own subscriptions table (keyed by userId) — no new Clerk features required.
5. Stripe Requirement
Current state: @stripe/react-stripe-js + @stripe/stripe-js installed but zero code usage (only a stripe-vendor manual chunk in vite.config.js). No stripe server package, no webhook route, no /api/subscriptions route (grep confirmed).
Minimum objects
Stripe object	Required?	Why / where
Customer	✅	Needed as the subscription holder, metadata.userId = <clerk id> for the idempotent lookup
Checkout Session	✅	Hosted page = the entire billing UI; returns url from POST /api/subscriptions/checkout
Subscription	✅	The entitlement itself (customer.subscription.* webhooks)
Webhook	✅	POST /api/webhooks/stripe — the only trustworthy way to learn payment state; nothing frontend-initiated can be trusted
Not needed: PaymentIntent/SetupIntent (no one-off payments, no saved cards), Invoice/Refund handling in MVP, Billing Portal is nice-to-have (provides cancel/upgrade free of charge).
Source of truth — recommendation
Stripe  →  source of truth for billing state
    ↓
App DB (`subscriptions` table)  →  cached/normalized entitlement (throttled by webhook)
    ↓
Clerk metadata  →  NOT used (redundant; would need another write path)
Why: the existing codebase reads entitlements server-side per request (server.js route guards); Clerk metadata would add a second independent write path that can go stale, while the DB is already the natural place the backend checks. Stripe remains authoritative; the DB row is a projection updated purely by the webhook. Client never receives the entitlement from Stripe directly — it reads an authenticated GET /api/subscriptions endpoint.
6. Free / Trial / Pro Entitlement Model
Based strictly on what the product model needs (no pricing/limits invented):
Tier	What exists today	What gating is needed
Guest	Default quizzes, results	No new gate; optionally suppress "custom content" affordances
Free / Registered / Trial	Clerk identity + per-user history	Read-only default quizzes + history + trial custom content — trial status = a trial row in subscriptions, not a separate feature
Pro	—	Unlock custom content creation + unlimited storage; enforced server-side
Necessary entitlement checks (ordered by actual codebase need):
- isAuthenticated — exists (src/api/auth.js:37-39; backend requireAuthOrReject)
- isSubscribedOrTrial(userId) — the single server-side gate on the write endpoints (POST /api/questions, /api/fill-blank-questions, /api/categories + their DELETEs)
- hasAccess(userId) — preset seam named in the blueprint (plan-docs/phase-03-clerk-auth-plan.md:11,13), currently absent in code
- canCreateNode → reduce to hasAccess — nodes are browser-local today (src/lib/quizNodes.js); no server concept exists, so no server check is possible until you decide to make nodes server-side (not required for MVP — see §11)
Not needed as separate predicates: canCreateQuiz, canCreateCategory, canCreateNode — one entitlement check on the group of mutation endpoints suffices in MVP.
7. Database Requirement
Answer: Yes — you need the existing SQLite DB. Clerk handles identity and Stripe handles billing truth, but only your DB can hold (a) per-user ownership of custom content and (b) the normalized subscription state. Without a DB, nothing connects a Clerk userId to quizzes the user created or to their paid status.
Most minimal schema (derived from existing needs — nothing speculative)
-- Existing tables stay untouched except adding ownership:
ALTER TABLE custom_questions      ADD COLUMN user_id TEXT DEFAULT '';   -- ''/'builtin' = shared/default
ALTER TABLE fill_blank_questions  ADD COLUMN user_id TEXT DEFAULT '';
ALTER TABLE categories            ADD COLUMN user_id TEXT DEFAULT '';   -- builtin rows stay user_id=''

-- NEW: the only truly new table
CREATE TABLE IF NOT EXISTS subscriptions (
  user_id              TEXT PRIMARY KEY,          -- Clerk userId
  stripe_customer_id   TEXT,
  stripe_subscription_id TEXT,
  plan                 TEXT NOT NULL DEFAULT 'free',   -- 'free'|'pro'
  status               TEXT NOT NULL DEFAULT 'inactive',-- 'active'|'trialing'|'past_due'|'canceled'
  trial_ends_at        TEXT,
  current_period_end   TEXT,
  updated_at           TEXT
);
Entities explicitly not added: users (Clerk is identity source of truth), quizzes (a quiz is just node_slug + difficulty + category filter over the question tables — see src/lib/quizData.js:1106-1127), nodes (nodes are derived from the node_slug column; a nodes table would only matter once server-side node creation/gating is desired — post-MVP).
SQLite: sufficient or not?
Sufficient for MVP. Reasons tied to this codebase:
- Server is a single Node process (server.js), single writer — SQLite's one-writer constraint is not hit.
- Deployment: server.js:183 already honors DB_PATH, so pointing it at a persistent disk volume is a config change (*:8 in .env.example).
- Data volume is small (static JS question pool, per-user rows).
Limitations:
- Needs persistent disk — anywhere containers are ephemeral, SQLite must live on a mounted volume (Render/ Railway disk, Fly volume), else data is wiped on redeploy.
- Single-writer / no horizontal scale — you cannot run 2+ app replicas against the same SQLite file.
- No managed backups/HA — backup is a cron/sqlite3 .backup job you own (production-launch-plan.md:104).
- Machine-bound — later fine-grained scaling, edge/multi-region, or managed backups are impossible with SQLite.
Move to PostgreSQL when: you need ≥2 instances (HA/scale), or you want managed backups/PITR, or you migrate to a hosted auth+DB (Supabase). The seam already exists (DB_PATH env override + the db handle in server.js), so Postgres is a later Phase-4 swap, not a prerequisite.
8. Existing Architecture → SaaS Architecture
Already Exists
- Clerk auth (full seam): src/main.jsx, src/api/auth.js, httpClient.js, server.js:26-35, Header, /history guard.
- API layer + local-first fallback everywhere: src/api/*.
- User-scoped history: server.js:441-474.
- SQLite + idempotent seed of defaults: server.js:102-249.
- Production single-process runtime (static + SPA fallback): server.js:486-491.
- Env-var seams: HOST/PORT/DB_PATH (server.js:183,494-495, vite.config.js:12-13).
Must Add
1. user_id ownership on custom_questions, fill_blank_questions, categories + server-side WHERE-clause scoping (server.js handlers) — and retire the shared-global reads at src/api/quiz.js:81-82,137-138.
2. subscriptions table + /api/subscriptions/checkout, /api/subscriptions/portal, /api/webhooks/stripe (raw body + signature verification).
3. Server-side entitlement check on mutation endpoints (requireAuthOrReject stays, plus subscribed check).
4. stripe server package + STRIPE_* env vars (in .env/host, not committed).
5. Client: gated "custom content" UI + subscription status read from an authenticated endpoint.
Should NOT Add Yet
- Per-user nodes table / server node management (nodes stay browser-local).
- users table, user profiles, roles, admin panel.
- PostgreSQL / Supabase migration.
- Queues, caching, Redis, event bus, microservices — the webhook handler + a synchronous DB upsert is enough.
- Clerk Billing components or Client-side entitlement checks as a security mechanism (see §9).
9. Security Requirements
What must be enforced server-side only (NOT trusted in the frontend)
Everything that grants access. The frontend can hide or redirect, but an attacker bypasses it trivially. Specifically:
- Entitlement / subscription status — any client-sent "I'm a pro user" flag is fake. Source = server lookup in subscriptions table.
- User ownership — question/category rows must be scoped by server userId (from verified Clerk session), never by client-supplied userId.
- Write access — unauthenticated guests creating custom content must be rejected by the server; client-local save is a dev-only fallback (src/api/quiz.js:110-131 shows writes succeed locally on 401 — must be re-driven through auth in prod).
- Webhook authenticity — verify Stripe-Signature with STRIPE_WEBHOOK_SECRET on a raw-body endpoint; reject unsigned calls.
Current strengths / gaps mapped
Requirement	Status
Authentication	Done (Clerk, optional-at-runtime)
Authorization (per-resource)	❌ Missing for questions/categories (no user_id)
Server-side input validation	❌ Gap: client validates (questionValidation.js), but POST /api/questions etc. insert any body (server.js:344-359) — decoding JSON blobs, but no schema checks server-side
CORS	⚠️ Wide open — app.use(cors()) (server.js:17); must restrict to own origin via CLIENT_ORIGIN (production-launch-plan.md:103)
Stripe webhook secret	N/A (no Stripe yet) — must be in host env, never in repo
Secrets	✅ Good: .env gitignored (*.env.*, !.env.example); live .env contains only HOST/PORT/DB_PATH — no committed Clerk/Stripe keys; Node-side lookup only (VITE_ prefix rule keeps secrets out of bundles, vite.config.js/src/main.jsx:12)
JWT storage	⚠️ quiz_auth_token_v1 in localStorage (src/api/auth.js:7) — XSS exposure surface; acceptable MVP tradeoff, note for later
10. Migration Risk
Low Risk
- History auth/scoping — already fully user-scoped (server.js:441-474).
- API layer / local-first fallback — pattern proven across src/api/*; extending it with auth is additive.
- Default-quiz seed — seedBuiltIn* is idempotent and DB-independent (server.js:102-179); migration won't touch it.
- Deployment packaging — single process already serves dist + SPA fallback (server.js:486-491).
- Env seams — DB_PATH, HOST, PORT exist; adding STRIPE_* mirrors the Clerk pattern.
Medium Risk
- Custom content ownership — src/api/quiz.js:77-131 (get/save custom), src/api/categories.js:77-149, plus server.js:339-437 handlers all assume a shared store. Making them per-user touches every layer (schema, queries, client merge logic). Existing shared custom rows become invisible (or get a manual backfill).
- Client save path without auth — removing the "works offline" write-through (writes succeed locally, sync silently fails) changes UX semantics (users will see data vanish across browsers); needs a deliberate offline/online policy.
High Risk
- Stripe subscription subsystem — greenfield: no billing code, no webhook route, no subscription storage, plus a hard external dependency (needs a public HTTPS URL). Highest effort + events + failure modes.
- Server-side entitlement enforcement — touches the same mutation endpoints as ownership; combined change is the riskiest single unit of work.
Note: AGENTS.md/README are stale (describe "no auth layer", React 18/Vite 6) — a doc-sync is required as part of any implementation.
11. Recommended Minimal Architecture
Authentication:  Clerk (already wired — Phase 3)
Database:        SQLite on a persistent disk (existing DB + 2 additive changes)
Billing:         Stripe Checkout + Customer Portal + ONE webhook route
Hosting:         Render web service + persistent disk (single Node process, no Dockerfile)
Default quizzes: keep current dual path (static arrays + seeded SQLite builtin rows)
Custom quizzes:  SQLite rows now OWNED by user via user_id column + server WHERE scoping
Categories:      same ownership treatment as custom quizzes (user_id on categories)
Nodes:           remain browser-local (localStorage) — node is a slug, server needs nothing
History:         unchanged (already user-scoped) — only add read-through for guests = empty
Subscription:    app DB `subscriptions` table; Stripe = source of truth, webhook = writer
Architecture shape (matches the prompt's target, verified compatible with this codebase):
Browser (React SPA, local-first reads)
   ↓ /api/* (Bearer via Clerk session)
Express (server.js)
   ├── Clerk (@clerk/express — identity)              [existing]
   ├── SQLite (ownership + subscriptions table)        [existing DB + users-ownership + new table]
   └── Stripe (Checkout + Portal + /api/webhooks/stripe) [new]
12. Implementation Scope (no implementation performed)
1. DB layer: add user_id columns to custom_questions, fill_blank_questions, categories (reuse ensureColumn, server.js:96-100); add subscriptions table.
2. Ownership: server-side filter/scope POST/DELETE /api/questions, /api/fill-blank-questions, /api/categories by getAuth(req).userId; keep source='builtin' rows public-read.
3. API client: ensure src/api/quiz.js and src/api/categories.js stop merging the global pool once auth is active; keep local-first as true offline fallback only.
4. Stripe server package + routes: stripe npm dep; POST /api/subscriptions/checkout (Customer + Checkout Session, metadata.userId), POST /api/subscriptions/portal; POST /api/webhooks/stripe raw-body with Stripe-Signature verify → upsert subscriptions (events: checkout.session.completed, customer.subscription.updated/deleted).
5. Entitlement: hasAccess(userId) helper; apply to the mutation group; expose authenticated GET /api/subscriptions for client UI.
6. Clerk-env audit: the integration is done; only add VITE_CLERK_PUBLISHABLE_KEY/CLERK_SECRET_KEY values in host env, CORS restriction (CLIENT_ORIGIN), and server-side payload validation on the write endpoints.
7. Hosting: Render web service — build pnpm install && pnpm build, start node server.js, attach persistent disk, DB_PATH → disk mount. Stripe webhook URL configured to https://<app>/api/webhooks/stripe.
8. Docs sync: update AGENTS.md (§0 "dormant deps / no auth" claims) + README stack.
13. Hosting Comparison
Criteria	Railway	Render	Fly.io
Node deployment	✅ Railpack auto-detect	✅ Native Node runtime	✅ Dockerfile (or Node builder)
SQLite persistence	✅ Volumes (per-service)	✅ Persistent Disks (SSD)	✅ Fly Volumes (per-machine)
Persistent volume	✅	✅ (paid only; disk disables zero-downtime deploys)	✅ (most flexible)
HTTPS	✅ auto on custom domains	✅ managed SSL, auto on *.onrender.com + custom domains	✅ fly-proxy auto TLS
Git deployment	✅ push + railway up	✅ Git-connected auto-deploy (no CLI needed)	⚠️ via GitHub Actions/fly deploy (CLI-first)
Stripe webhook	✅ public URL + env vars	✅ same	✅ same
Clerk integration	✅ env vars only	✅ env vars only	✅ env vars only
Operational complexity	Low	Lowest (dashboard + Blueprint, no CLI)	Medium–High (regions, machines, possible LiteFS for SQLite across machines)
Pick: Render. Technical reasons only: (1) the app is a single Node process already serving everything (server.js) — Render's plain web service runs exactly that with no Dockerfile; (2) SQLite needs a persistent disk and Render disks are first-class, documented for SQLite apps; (3) managed SSL + Git auto-deploy means the only moving parts are env vars (DB_PATH, Clerk/Stripe keys) and the webhook URL, matching the already-built DB_PATH seam. Railway is the close second (faster ramp, but volume-as-add-on + usage-based billing adds cost variance); Fly.io is rejected here purely because its extra machinery (machines, volumes, regional mapping) is overkill for one process; note both Render and Railway caveats: a disk-attached service can't horizontally scale — which is already your SQLite constraint.
(Platform facts web-verified 2026-07/08; treat pricing/plan names as re-check-at-signup.)
14. Open Questions
1. Shared-custom-data migration: existing rows with no owner exist in dev DBs — keep invisible, or backfill to an "admin/owner"? (Phase-3 plan already accepted "legacy rows invisible" for history.)
2. Guest loses quiz results on 401 today (src/api/history.js:15-23) — acceptable, or prompt guests to sign in to save?
3. Trial mechanics: is trial a fixed-length trialing status (Stripe Checkout trial_period_days), or is "registered = trial" a local rule (no Stripe trial object)? This changes the webhook handler.
4. Node persistence: confirm nodes stay browser-local for MVP (the recommendation above) vs. server-side nodes once Pro gating of nodes is wanted.
5. Bundle cleanup: stripe-vendor manualChunk (vite.config.js:33-34) currently forces the unused Stripe client into the build — should be wired only when the client (@stripe/react-stripe-js) is actually used, or dropped.
Bottom line
How does QuizMaster add Clerk + Stripe + persistence with minimal new infrastructure while preserving the default-quiz architecture?
Clerk is already integrated — reuse it as-is. Stripe = one webhook + two endpoints + one subscriptions table on the existing Express/SQLite process; no queues, no Postgres, no hosted auth DB. Persistence = extend the current SQLite schema with ownership (user_id on the three shared tables) instead of introducing any new storage system; default quizzes survive untouched because they're source='builtin' rows separate from user-owned rows. Total new infrastructure: zero new services — just a Render web service with a persistent disk pointing DB_PATH at it, and 3 env-variable groups (Clerk, Stripe, disk path). The default-quiz architecture (static seed → SQLite builtin rows → public GET → local-first fallback) is preserved exactly as designed.
No files were modified during this audit.
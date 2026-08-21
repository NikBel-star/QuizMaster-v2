# AGENTS.md

## 0. Project Purpose and Operational Context

QuizMaster V2 is a JavaScript-quiz learning platform. It is a React 19 SPA
(frontend in `src/`, react-router-dom 7), served in dev by Vite 8 (Rolldown),
with an Express 5 backend (`server.js`) and a SQLite database. It is a
single-package repo (not a monorepo) and is not yet productionized.

Entrypoints:
- Frontend: `index.html` -> `src/main.jsx` -> `src/App.jsx` (React Router:
  `/`, `/quiz`, `/results`, `/history`, `/editor`, `/settings`).
- Backend: `server.js` -> Express on `127.0.0.1:3001` (`HOST`/`PORT` env override).

Persistence:
- SQLite via the `sqlite`/`sqlite3` modules. The DB file is `database.sqlite`
  at the repo root, gitignored (not tracked) and self-seeding builtin content
  on first run; the path is overridable via the `DB_PATH` env var.
- Non-DB user state lives in browser localStorage keys: `quiz_nodes_v1`,
  `quiz_active_node_v1`, `quiz_categories_v1`, `quiz_custom_questions_v1`,
  `quiz_custom_fill_blank_v1`, `quiz_auth_token_v1`, `app-theme`, `quiz_lang`.
- Questions, categories, and history are node-scoped via `node_slug` (the DB
  column). On the wire and in localStorage the same concept is **`domainSlug`**
  (canonical quiz field); see the canonical contract in §4.

External services for local operation: **none**. No Docker/Redis/DB server.
Run `pnpm dev` and both processes start locally. The frontend reaches the
backend only through the Vite proxy in `vite.config.js` (`/api ->
127.0.0.1:3001`), so the backend must be on `3001` during dev.

Config precedence: shell env > `.env` > defaults for `HOST`/`PORT`/`DB_PATH`
(see `server.js` dotenv loading and `vite.config.js` `loadEnv`).

Auth (Clerk Core 3) is wired end-to-end but runtime-optional:
- Backend: `clerkMiddleware()` mounts only when `CLERK_SECRET_KEY` is set;
  protected routes use `requireAuthOrReject` (mounts as `requireAuth()` when
  keys present, plain 401-rejecting middleware otherwise) — `server.js`.
- Frontend: `ClerkProvider` + `AuthBridge` mount only when
  `VITE_CLERK_PUBLISHABLE_KEY` is set; session token is bridged to the client
  and attached as `Authorization: Bearer` on `/api/*` calls (see `src/main.jsx`,
  `src/api/auth.js`, `src/api/client/httpClient.js`).
- Anonymous/local-first mode: with no keys the app works fully locally; the
  client guard on `/history` is bypassed and protected mutations 401 on the
  server while the client falls back to localStorage (by design).
- Env vars (see `.env.example`): `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`,
  `VITE_CLERK_PUBLISHABLE_KEY`. Never commit real values.

Route-protection rule (server.js): every `GET` (`/api/categories`,
`/api/questions`, `/api/fill-blank-questions`, `/api/domains`,
`/api/quiz-bank/:domainSlug`, `/health`) is public; every mutation
(`POST`/`DELETE` on questions, fill-blank, categories, domains) plus
`/api/history` (GET and POST) passes `requireAuthOrReject`. History is the
only user-scoped entity (`quiz_history.user_id`); custom questions, fill-blank
rows, categories, and domains carry `user_id` (builtin rows use `''`) —
ownership is enforced by the routes, not a shared global store.

Notable dormant dependencies: Stripe SDK packages (`@stripe/*`) are installed
and split into a `stripe-vendor` manual chunk (`vite.config.js`) but are wired
into no code — left pinned for Phase 4.

## 1. Project Layout

- Package manager: pnpm (scripts use pnpm). The only lockfile is
  `pnpm-lock.yaml`; `packageManager: pnpm@10.15.0` is pinned in `package.json`.
- Runtime: Node 20.9+, pinned via `"engines": { "node": ">=20.9.0", "pnpm": ">=9" }`
  in `package.json` (Clerk Core 3 floor). No `.nvmrc`.
- Monorepo: No.
- Task runner: None (no turbo/nx).

## 2. Commands

| Task              | Command               |
|-------------------|-----------------------|
| Install           | `pnpm install`        |
| Build             | `pnpm build`          |
| Dev               | `pnpm dev`            |
| Typecheck         | `pnpm typecheck`      |
| Lint              | `pnpm lint`           |
| Lint (auto-fix)   | `pnpm lint:fix`       |
| Test              | `pnpm test`           |
| Shape parity      | `pnpm verify:shape`   |
| Format            | (none configured)     |

## 3. Code Style

- Language: JavaScript/JSX (config files are JS). `pnpm typecheck` runs
  `tsc -p ./jsconfig.json` with `checkJs: false`, so it does NOT type-check
  files — treat it as a config sanity pass, not real type checking.
- Path alias: `@/* -> ./src/*` (`jsconfig.json` and `vite.config.js`). It
  resolves in Vite/tsc only — NOT in plain Node (see the server.js gotcha in
  §4 and §6).
- Naming: React components are PascalCase in both file and component name
  (`QuestionCard.jsx`, `AppLayout.jsx`); page views PascalCase (`src/pages`);
  libs/hooks camelCase (`quizData.js`, `useTheme.js`).
- Formatting: no Prettier config present; indentation is 2 spaces; quoting and
  semicolons are inconsistent across files — do not reformat whole files.
- Error handling: validation in `src/lib/questionValidation.js` throws
  `Error(buildError(...))`; Express route handlers use try/catch and respond
  `res.status(500).json({ error: message })`.

## 4. Project Conventions

- No internal workspace packages. Shared app code lives in `src/lib` (data +
  pure helpers + composition), in `src/api` (client fetch layer, see below),
  and shadcn-style components in `src/components/ui`.
- Imports: app code uses the `@/` alias (e.g. `import App from '@/App.jsx'`);
  intra-folder code uses relative imports. Code reachable from `server.js`
  (plain Node ESM) must use relative imports with `.js` extensions — `@/`
  is not resolvable outside Vite.
- Folder structure: `src/api` (client fetch layer), `src/pages` (route views),
  `src/components/{layout,quiz,editor,settings,common,ui}`, `src/lib`
  (data/helpers), `src/hooks`, `src/utils`.
- `src/api` (filled in Phase 2b) holds all `/api/*` fetch logic:
  `src/api/{client/httpClient.js, quiz.js, history.js, categories.js, auth.js}`.
  `src/utils` has no real use yet (only a shadcn `index.ts` leftover; `cn`
  comes from `src/lib/utils.js`). `src/lib` is excluded from both eslint and
  the jsconfig include; `src/api` is linted (eslint) but excluded from the
  jsconfig include — lint covers the api layer, typecheck covers neither.
- Local-first fail-safe (Phase 2 design, keep it): writes hit localStorage
  first, then sync to `/api/*` best-effort; a 401 or fetch failure is expected
  in anonymous mode and never surfaced as a hard error — see the try/catch
  patterns in `src/api/quiz.js` (`saveCustomQuestion`, `deleteCustomQuestion`)
  and `src/api/categories.js`. Do not "fix" these fallbacks into hard failures
  without a deliberate online/offline policy.
- Data model: everything is node-scoped (`node_slug`); categories are scoped
  per node with constants in `src/lib/quizCategories.js` (data) and API access
  via `src/api/categories.js`; active node handled in `src/lib/quizNodes.js`.

### Canonical quiz JSON contract (Phase 4.5 — never hand-roll)

The structural contract for every quiz (market AND localStorage) is locked:
**`src/lib/schema.js` is the single schema authority** used by BOTH `server.js`
and the client editors/API layer. Flat quizzes carry their full ancestor chain
inline: `id`, `type` (`"mcq" | "fill-blank"`), `domainSlug`, `level`
(`beginner|intermediate|advanced`), `categorySlug`, `source`, `isBuiltIn`
(derived from `source === 'builtin'`), `userId` + variant fields. Categories
use `slug/label/domainSlug/source/isBuiltIn/userId`; domains use
`slug/label/isDefault/source/isBuiltIn/userId/createdAt`. Reference:
`plan-docs/phase-04.5-json-consistency-plan.md` (this is the canonical spec).

Rules to follow:
- **Never hand-roll `type`, `isBuiltIn`, or ancestors** in UI/API code. Build
  quiz/category/domain objects through `src/lib/schema.js`
  (`normalizeQuizToWire`, `parseQuizFromWire`, `categoryToWire`,
  `domainToWire`, `buildQuizBankDocument`). The editor JSON tabs use
  `parseQuizFromWire` + `validateQuizHierarchy` before save
  (`src/lib/questionValidation.js`).
- The wire/local shape uses camelCase (`domainSlug`, `level`, `categorySlug`,
  `userId`); the DB columns stay snake_case (`node_slug`, `difficulty`,
  `category`, `user_id`) — translations only happen inside `schema.js`. The
  `node` concept is renamed `domain` on the wire and in UI labels, but DB
  column names are **not** migrated.
- Legacy inputs (`nodeSlug`, `difficulty`, `category`, `node_slug`, missing
  `type`, missing `isBuiltIn`) are accepted and normalized by `schema.js` —
  but they are never emitted.
- Verification: `pnpm test` (schema round-trips) and `pnpm verify:shape`
  (market ⇄ local structural parity against a running backend on 3945).
- Localization: `src/lib/i18n.jsx` defines en/ka/ru strings.
- Clerk Core 3 gotchas (repo knowledge, from Phase 3): `getAuth(req)` replaces
  `req.auth`; `<Show when="signed-in|signed-out">` replaces the removed
  `<SignedIn>/<SignedOut>`; never enable Clerk's `clerkFrontendApiProxy` opt-in
  (CVE-2026-34076). See `plan-docs/phase-03-clerk-auth-plan.md` for the full
  design.

### Role model (Phase E2)

Roles are determined by `getRole(userId)` in `server.js`:
- **`guest`**: no userId (anonymous)
- **`admin`**: userId in `ADMIN_USER_IDS` env var (comma-separated Clerk userIds)
- **`app_user`**: authenticated user not in admin allowlist

Admin capabilities:
- Bypass subscription checks (no trial/pro required)
- Set `requiredTier='free'` on any custom content (makes it guest-accessible)
- Delete any content (not just own)
- Overwrite any content (not just own)

`ADMIN_USER_IDS` env var: comma-separated Clerk userIds. Changing requires server restart. See `.env.example`.

### Dormant period (Phase E3)

After trial expiration, users enter a **dormant grace period** (`DORMANT_DAYS`, default 14):
- **Read access**: custom content remains visible (via `hasAccess()` → `hasAccessFor()`)
- **Write access**: mutations blocked (via `requireAccessOr403()` stricter check)
- **Content preservation**: content is NEVER deleted, only locked
- **Pro activation**: if user activates Pro during dormant, old trial-content stays accessible

State transitions:
```
Trial active (14d) → Dormant (14d) → Locked (no pro)
                     ↓ Pro activated
                  Pro active (content restored)
```

`DORMANT_DAYS` env var: grace period in days. Changing requires server restart. See `.env.example`.

### Stripe billing (Phase 4B)

Billing is optional at runtime — without Stripe keys the app works exactly as before.
Server-side Stripe SDK (`stripe` package) is dynamically imported only when `STRIPE_SECRET_KEY` is set.

Routes:
- `POST /api/webhooks/stripe` — webhook handler (raw-body capture for signature verification)
- `GET /api/subscriptions` — current subscription status (read-only, no side effects)
- `POST /api/subscriptions/checkout` — create Stripe Checkout session

Webhook events handled:
- `checkout.session.completed` → set `plan='pro', status='active'`
- `customer.subscription.updated` → update `status`, `current_period_end`
- `customer.subscription.deleted` → set `status='canceled'`

Idempotency: all webhook handlers use `ON CONFLICT(user_id)` keyed by user_id (subscriptions PK).

Env vars (see `.env.example`): `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ID`, `CLIENT_ORIGIN`.
Never commit real values. Server restart required after changing.

## 5. Agent Conventions

No repo-local custom agents are defined yet (no `.opencode/` present).
Project skills live in `.agents/skills/` (e.g. `opencode/SKILL.md` — the
locked architecture blueprint).

- Commit convention: All git commits must be delegated to @git-commit. Never
  run git commit directly. @git-commit produces structured commit messages and
  persists task summaries to project memory.
- Remote git rule: Never run git push, git pull, or git fetch. All git
  operations in this project are local only.
- Skill convention: `.agents/skills/` is project-owned. Every agent may create
  or update its own project-local skill file there (for example
  `.agents/skills/{yourModelName}/SKILL.md`) without separate permission when it
  records reusable project-specific patterns, gotchas, or workflows. Check
  existing skills at the start of a task and update your own skill after
  significant discoveries.

## 6. Do Not

- Do not edit `src/components/ui/*` directly — it is generated shadcn output
  excluded from lint/typecheck; treat as vendor.
- Never run git commit/push/pull/fetch directly (delegate to @git-commit;
  local-only).
- Do not treat `pnpm typecheck` as real type checking (`checkJs: false`).
- Do not start only the Vite server in dev without the backend on
  `127.0.0.1:3001` — all `/api` calls go through the dev proxy and will fail
  otherwise.
- Do not assume `pnpm start` is a prod server: it is the dev alias
  (concurrently backend + Vite). For production, run `pnpm build` then
  `node server.js` — it serves the built `dist/` with an SPA fallback
  (non-`/api` GET -> `index.html`).
- Do not put fetch/API logic back into `src/lib` — all `/api/*` calls live in
  `src/api/` only; `src/lib` is data + pure helpers + composition.
- Do not use `@/` alias imports in code reachable from `server.js` (Node ESM
  has no alias resolver) — use relative `.js` paths there.
- Do not delete `plan-docs/production-launch-plan.md` (production roadmap),
  `plan-docs/phase-03-clerk-auth-plan.md` (Clerk design), or
  `plan-docs/subscriptions-stripe-plan.md` (Phase 4 billing roadmap).
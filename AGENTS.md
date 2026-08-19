# AGENTS.md

## 0. Project Purpose and Operational Context

QuizMaster V2 is a JavaScript-quiz learning platform. It is a React 18 SPA
(frontend in `src/`), served in dev by Vite, with an Express backend
(`server.js`) and a SQLite database. It is a single-package repo (not a
monorepo) and is not yet productionized.

Entrypoints:
- Frontend: `index.html` -> `src/main.jsx` -> `src/App.jsx` (React Router:
  `/`, `/quiz`, `/results`, `/history`, `/editor`, `/settings`).
- Backend: `server.js` -> Express on `127.0.0.1:3001` (`HOST`/`PORT` env override).

Persistence:
- SQLite via the `sqlite`/`sqlite3` modules. The DB file is `database.sqlite`
  at the repo root, gitignored (not tracked) and self-seeding builtin content
  on first run; the path is overridable via the `DB_PATH` env var.
- Non-DB user state lives in browser localStorage keys: `quiz_nodes_v1`,
  `quiz_active_node_v1`, `quiz_categories_v1`, `app-theme`.
- Questions, categories, and history are node-scoped via `node_slug`.

External services for local operation: **none**. No Docker/Redis/DB server.
Run `pnpm dev` and both processes start locally. The frontend reaches the
backend only through the Vite proxy in `vite.config.js` (`/api ->
127.0.0.1:3001`), so the backend must be on `3001` during dev.

Config precedence: shell env > `.env` > defaults for `HOST`/`PORT`/`DB_PATH`
(see `server.js` dotenv loading and `vite.config.js` `loadEnv`).

Notable dormant dependencies: Stripe SDK packages (`@stripe/*`) are installed
but not wired into any code. There is no authentication layer yet (no
login/session anywhere).

## 1. Project Layout

- Package manager: pnpm (scripts use pnpm). The only lockfile is
  `pnpm-lock.yaml`; `packageManager: pnpm@10.15.0` is pinned in `package.json`.
- Runtime: Node 18+, pinned via `"engines": { "node": ">=18", "pnpm": ">=9" }`
  in `package.json`. No `.nvmrc`.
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
| Format            | (none configured)     |
| Test (all)        | (none configured)     |
| Test (single)     | (none configured)     |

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
  `src/api/{client/httpClient.js, quiz.js, history.js, categories.js}`.
  `src/utils` has no real use yet. `src/lib` is excluded from both eslint and
  the jsconfig include; `src/api` is linted (eslint) but excluded from the
  jsconfig include — lint covers the api layer, typecheck covers neither.
- Data model: everything is node-scoped (`node_slug`); categories are scoped
  per node with constants in `src/lib/quizCategories.js` (data) and API access
  via `src/api/categories.js`; active node handled in `src/lib/quizNodes.js`.
- Localization: `src/lib/i18n.jsx` defines en/ka/ru strings.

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
- Do not delete `plan-docs/production-launch-plan.md` (production roadmap).
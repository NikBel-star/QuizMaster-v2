---
type: execution
status: completed
date: 2026-08-19
completed: 2026-08-20
validated_by: build-agent
depends_on: [phase-03-complete]
tags: [depviz, modernization, react, express, vite, router, phase-3.5]
---

# QuizMaster V2 — Phase 3.5 Plan: Dependency Modernization

Goal: bring every dependency as close to latest as feasible on the current
**React-18-era codebase**, in isolated, independently-verifiable logical units.
Owner decision (Option B): Phase 3 (Clerk) is committed first (`98bc02f`);
this phase runs after it, with **its own plan/validation/commit per unit**.

This plan is a partner document to `phase-03-clerk-auth-plan.md` and does not
touch Tailwind 4 / TS 7 / Stripe (deferred, separate phases).

## Current state (verified live on 2026-08-19)

- Node **v22.18.0** — satisfies the engine floor of every latest target checked
  (vite 8 `^20.19||>=22.12`, eslint 9.x, concurrently 10 `>=22`, sqlite3 6
  `>=20.17`, eslint-plugin-react-hooks 7 `>=18`).
- `package.json` caret-ranges already pulled some deps to latest: `cmdk 1.1.1`,
  `embla-carousel-react 8.6.0`, `cors 2.8.6`, `lodash 4.18.1`,
  `next-themes 0.4.6`, `@tanstack/react-query 5.101.4`, `react-hook-form 7.85.0`,
  `tailwind-merge 3.6.0`, `sonner 2.0.8`, `input-otp 1.5.0` — **nothing to do there**.
- Clerk Core 3 (`@clerk/react@6.14.4`, `@clerk/express@2.1.59`) already peer-
  compatible with React 19 (`^18 || ~19.x`) and Express 5 (`^4.17 || ^5.0`).
- **Dormant packages (installed, imported nowhere in `src/`, `server.js`,
  configs):** `react-quill`, `react-leaflet`, `three`, `recharts`, `jspdf`,
  `html2canvas`, `moment`, `zod`, `@hookform/resolvers`, `lodash`,
  `@hello-pangea/dnd`, `react-markdown`, `react-hot-toast` (only a comment in
  `ui/use-toast.jsx`), `canvas-confetti`, `@stripe/react-stripe-js`,
  `@stripe/stripe-js`, `baseline-browser-mapping`.
- `react-day-picker` (`ui/calendar.jsx`) and `react-hook-form` (`ui/form.jsx`)
  live only in **unused shadcn vendor files** — bumping them has no app impact.
- `vite.config.js` has `manualChunks` referencing `recharts`, `react-markdown`,
  `react-quill`, `three`, `react-leaflet`, `@stripe` even though those are
  dormant — harmless now, must be re-checked after Vite 8 (Rolldown) migration.

## Constraints / guards

1. Each logical unit = **one commit** (owner preference: better granularity).
2. After every unit: `pnpm build` + `pnpm lint` + `pnpm typecheck` + targeted
   smoke (Express/route-sensitive units get the full `/api/*` + SPA-fallback
   run again). No `git push`/`pull`/`fetch` (local-only rule).
3. `src/components/ui/*` is generated shadcn vendor — never edited; only its
   deps may be bumped (peer-verified first).
4. Dormant packages get **no migration work** — bump or remove, never port.
5. `dist/` and `database.sqlite` never enter commits.

## Scope

### Tier 1 — low-risk bumps (batch, one commit)

Already-latest list above is a no-op. Actual Tier-1 pending items:

| Package | Current → Target | Note |
|---|---|---|
| `date-fns` | 3.6.0 → 4.4.0 | Only usage: `History.jsx` `format()` (stable API). v4 breaking changes are ESM/types — `format` unchanged. |
| `@types/node` | 22.20.1 → 26.2.0 | dev-only, jsconfig `checkJs:false`. |
| `globals` | 15.15.0 → 17.11.0 | dev-only, eslint config consumer. |
| `autoprefixer` / `postcss` | 10.5.4 / 8.5.26 | keep latest within line (no major). |
| `eslint` stack (dev) | 9.39.5 | **STAYS on 9.x** — eslint 10 blocked: `eslint-plugin-react@7.37.5` peer caps at eslint `^9.7` (no 10). Keep pinned current. |

Risks: minimal. Validation: build + lint + typecheck + `/health` smoke.

### Tier 2 — major, peer-verified (separate commits)

Each unit is prefixed with its own smoke scope.

**Unit A — `vite` + `@vitejs/plugin-react` (coupled)**
| Package | Current → Target | Engine / Peer |
|---|---|---|
| `vite` | 6.4.3 → 8.2.1 | node `^20.19||>=22.12` ✅ |
| `@vitejs/plugin-react` | 4.7.0 → 6.0.5 | peer vite `^8.0.0`; peers `@rolldown/plugin-babel`, `babel-plugin-react-compiler` (optional) |

- **Risk:** Vite 8 is Rolldown-based; `rollupOptions.manualChunks` and the dev
  `/api` proxy must be re-verified. If `manualChunks` becomes unsupported/renamed,
  refactor to the new `advancedChunks`/`output` equivalent (only config change —
  not app code). Proxy config is standard `server.proxy` and expected to carry over.
- **Smoke:** `pnpm build` (inspect chunk output), `pnpm lint`, `pnpm typecheck`,
  boot both servers (`pnpm dev` alias) and hit `/health` + a public GET through
  the proxy (would run on 3001).

**Unit B — `react` / `react-dom` / `@types/*` (paired)**
| Package | Current → Target | Peer |
|---|---|---|
| `react`, `react-dom` | 18.3.1 → 19.2.8 | `@clerk/react` OK, `@clerk/express` unaffected (server-side) |
| `@types/react` | 18.3.31 → 19.2.18 | paired |
| `@types/react-dom` | 18.3.7 → 19.2.4 | paired with `@types/react@19` |
| `react-leaflet` | 4.2.1 → 5.0.0 | v5 **requires** react ^19 (dormant, but peer forces bump or remove) |
| `react-quill` | 2.0.0 | **blocker**: peer caps at react `^18` (no 19). Dormant — see decision below. |

- Verified React-19 peers of the real app graph: `framer-motion 13` (^18||^19),
  `lucide-react 1.x` (incl 19), `@tanstack/react-query` (^18||^19), `sonner`,
  `cmdk`, `vaul`, `input-otp`, `react-resizable-panels 4` (^18||^19), `next-themes`,
  `@hello-pangea/dnd 18` (^18||^19), `react-markdown 10` (>=18), `react-day-picker 10`,
  `react-hook-form`, `@stripe/react-stripe-js 6` (>=16.8<20).
- **React 19 gotchas for this codebase:** function-component `defaultProps` removed
  (none in `src/`), ref-as-prop now native (no usage), Strict semantics unchanged
  (no `<StrictMode>` in `main.jsx` currently). Radix UI already on recent minors.
- **Smoke:** build, lint, typecheck + manual SPA walk of `/`, `/quiz`, `/results`,
  `/history` (anonymous mode), `/editor`, `/settings`.

**Unit C — `express` (alone: routing order)**
| Package | Current → Target | Peer |
|---|---|---|
| `express` | 4.22.2 → 5.2.1 | `@clerk/express` peer `^4.17||^5.0` ✅ |

- **Risk:** Express 5 removed wildcard `*` route syntax in favor of `/*splat`,
  but `server.js` SPA fallback is a plain `app.use((req,res)=>...)` middleware
  (no wildcard path) — unaffected. Route params (`:id`, `:slug`) unchanged.
  Routing order stays: cors → json → compression → [clerk] → api → health →
  static → SPA fallback.
- **Smoke:** full route re-run on temp DB: `/health` 200; public GETs 200;
  POST/DELETE + history → 401 (anonymous mode); SPA fallback serves index.html
  for `/quiz`; static assets served.

**Unit D — `react-router-dom` (alone: routes)**
| Package | Current → Target | Peer |
|---|---|---|
| `react-router-dom` | 6.30.4 → 7.18.2 | react >=18, node >=20 ✅ |

- **Risk:** v7 is a library+framework package; `BrowserRouter/Routes/Route/
  Link/useNavigate/useParams` API is preserved in declarative mode. `Suspense` +
  lazy routes (`App.jsx`) unchanged. Check no deprecated `Navigate`/pathname
  usage changed URLs (`/quiz`, `/results`, `/history`, `/editor`, `/settings`, `/`).
- **Smoke:** build, lint, typecheck + manual navigation across all 6 routes
  (anonymous mode; `/history` guard visible once Clerk key added later).

**Unit E — remaining independent majors (batch)**
| Package | Current → Target | Peer |
|---|---|---|
| `framer-motion` | 11.18.2 → 13.1.0 | ^18||^19 |
| `lucide-react` | 0.475.0 → 1.32.0 | ^16.5.1–^19 |
| `react-resizable-panels` | 2.1.9 → 4.12.3 | ^18||^19 |
| `react-day-picker` | 8.10.2 → 10.0.1 | >=16.8 (unused vendor) |
| `react-markdown` | 9.1.0 → 10.1.0 | dormant |
| `react-hot-toast` | 2.6.0 | dormant, already latest |
| `@hello-pangea/dnd` | 17.0.0 → 18.0.1 | dormant, ^18||^19 |
| `@hookform/resolvers` | 4.1.3 → 5.9.1 | dormant, zod ^3.25\|\|^4 |
| `zod` | 3.25.76 → 4.4.3 | dormant |
| `three` | 0.171.0 → 0.185.1 | dormant |
| `recharts` | 2.15.4 → 3.10.1 | dormant |
| `jspdf` | 4.2.1 | dormant, already latest |
| `html2canvas` | 1.4.1 | dormant, already latest |
| `moment` | 2.30.1 | dormant, already latest |
| `sqlite` | 5.1.1 | no newer |
| `sqlite3` | 5.1.7 → 6.0.1 | **native build** (`onlyBuiltDependencies`) — separate smoke |
| `concurrently` | 8.2.2 → 10.0.5 | node >=22 ✅ (scripts only) |
| `canvas-confetti` | 1.9.4 | dormant (no import found) |
| `eslint-plugin-react-hooks` | 5.2.0 → 7.1.1 | eslint ^10||^9 → compatible with eslint 9 |
| `eslint-plugin-react-refresh` | 0.4.26 → 0.5.4 | dev-only |
| `eslint-plugin-unused-imports` | 4.4.1 | peer eslint ^8||^9||^10 ✅ |

- **Smoke:** build, lint, typecheck; `sqlite3` unit gets its own DB smoke
  (`DB_PATH=/tmp/… node server.js`; `/health` SELECT 1 + one read + one write
  on a custom question with `?source=builtin`).

## Dormant blockers — decision needed

`react-quill@2.0.0` cannot coexist with React 19 (peer ^18-only) and is
imported nowhere. `react-leaflet` (dormant) must go 4→5 when React 19 lands.

- **Option 1 (recommended):** remove `react-quill` (+ optionally other fully
  dormant deps: `three`, `recharts`, `jspdf`, `html2canvas`, `moment`, `zod`,
  `@hookform/resolvers`, `@hello-pangea/dnd`, `react-markdown`, `react-leaflet`)
  as **repo hygiene** — unblocks React 19, shrinks `pnpm install` surface.
  Nothing references them (import-scan + `git grep`).
- **Option 2:** keep them pinned (react-quill stays 2.0.0; react-leaflet bumps
  to 5) and accept the extra dormant footprint + future native/audit surface.

Owner picks at validation time. Stripe deps (`@stripe/*`) stay pinned until
Phase 4 (integration will be written against latest then).

## Deferred (explicitly out of scope)

| Item | Why |
|---|---|
| `tailwindcss` 3.4.19 → 4.x | CSS-first config rewrite; touches dirty `src/index.css`; separate visual-regression phase after index.css is clean. |
| `typescript` 5.9.3 → 7.0.2 | `tsc` invoked with `checkJs:false`; TS 7 is a Go-native rewrite — low value now, higher risk. |
| `@stripe/*` | dormant; Phase 4 integration is written against latest directly. |
| `eslint` 9 → 10 | blocked by `eslint-plugin-react@7.37.5` peer (eslint `^9.7`); re-evaluate when a react-plugin major supporting eslint 10 ships. |
| `@types/node` >26 / other | none meaningful. |

## Rollback points

One commit per unit (Tier 1, A, B, C, D, E, + optional hygiene removal commit
before Unit B). If a unit fails its validation, it fixes in-place before moving
on — no half-done dependency states land in any commit.

## Verification checklist (per unit)

- `pnpm build` (no errors; confirm expected chunk set after Vite 8)
- `pnpm lint` (clean)
- `pnpm typecheck` (config sanity; `checkJs:false`)
- Route smoke on `DB_PATH=/tmp/… PORT=399x node server.js` + curl matrix
  (health/public/protected/SPA-fallback) for server-touching units
- Manual SPA walk for React/Router/framer-motion units
- `git status` scope check before handing each unit to `@git-commit`

## Open questions for the owner (validate before execution)

1. Dormant removal: **Option 1 (remove) or Option 2 (keep pinned)?** → **Option 1 (remove).** Owner approved 2026-08-20; 15 dormant packages removed in the hygiene commit `68778d6` (`react-quill`, `react-leaflet`, `three`, `recharts`, `jspdf`, `html2canvas`, `moment`, `zod`, `@hookform/resolvers`, `lodash`, `@hello-pangea/dnd`, `react-markdown`, `react-hot-toast`, `canvas-confetti`, `baseline-browser-mapping`) + `manualChunks` cleaned. Stripe deps (`@stripe/*`) kept pinned per plan.
2. Confirm unit commit order: Tier1 → A(vite) → B(react19) → C(express) → D(router) → E(batch)? → **Confirmed with adjusted order:** Tier1 → **B (react 19)** → **A (vite 8)** → C(express) → D(router) → E(batch), so later visual units run on React 19. Owner approved 2026-08-20.

## Completion log (2026-08-20)

All units executed, validated, and committed. Final full-regression on the finished
`package.json`/`pnpm-lock.yaml`: `pnpm build` · `pnpm lint` · `pnpm typecheck` all clean;
6-route headless-CDP browser smoke (console/network monitored) → **0 new regressions**;
both auth modes verified (anonymous `401` matrix / Clerk-dummy-keys `302` redirect matrix);
`/health` sqlite3 `SELECT 1` → `200`. Pre-existing ⚠️ `/history`-401-empty-state and
`/settings` color-input warning remain in backlog as designed. Working tree clean.

| Unit | Final version | Commit |
|---|---|---|
| Hygiene (dormant removal + manualChunks) | 15 deps removed | `68778d6` |
| Tier 1 (date-fns / @types/node / globals) | date-fns 4.4.0, @types/node 26.2.0, globals 17.11.0 | `5c9811d` |
| Unit B — react / react-dom / @types | react + react-dom 19.2.8, @types/react 19.2.18, @types/react-dom 19.2.4 | `7704947` |
| Unit A — vite / @vitejs/plugin-react | vite 8.2.1, @vitejs/plugin-react 6.0.5 | `80f3257` |
| Unit C — express | express 5.2.1 (server.js unchanged) | `06a7f58` |
| Unit D — react-router-dom | react-router-dom 7.18.2 (src unchanged) | `25bca94` |
| Unit E — remaining majors | framer-motion 13.1.0, lucide-react 1.33.0, react-day-picker 10.0.1, react-resizable-panels 4.12.3, sqlite3 6.0.1, concurrently 10.0.5 (→dev), eslint-plugin-react-hooks 7.1.1, eslint-plugin-react-refresh 0.5.4 | `55762b8` (restorePoint1) |

Deferred per plan: `tailwindcss` 4.x, `typescript` 7.x, `eslint` 10 (blocked by
`eslint-plugin-react@7.37.5` peer `^9.7`), `@stripe/*` (Phase 4).**
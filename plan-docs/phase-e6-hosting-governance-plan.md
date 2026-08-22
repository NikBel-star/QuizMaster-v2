---
type: execution
status: draft
date: 2026-08-21
validated_by: build-agent
depends_on: [phase-e5-quiz-composition-plan]
tags: [hosting, governance, deployment, render, docs, phase-e6]
---

# QuizMaster V2 — Phase E6 Plan: Hosting + Governance

Goal: productionize the app for **Render deployment**, document all env vars,
close the `production-launch-plan.md` checkboxes, and sync `AGENTS.md` with
the final state of the codebase. This is primarily a **deployment/docs** scope
— low code risk, no architecture changes.

---

## 1. What changes and why

### Current state

- App is functional locally (`pnpm dev`) but not productionized
- `production-launch-plan.md` has open checkboxes from earlier phases
- `AGENTS.md` documents the stack but lacks Stripe env vars section (partially
  added in 4D, needs final sync)
- No deployment configuration exists (Render, env vars, etc.)

### New behavior

1. **Render deployment**: web service config, persistent disk for SQLite,
   build/start commands documented
2. **Env var checklist**: all 13 env vars documented as a deployment reference
3. **Stripe webhook production URL**: documented for production setup
4. **`production-launch-plan.md` closure**: all checkboxes updated to reflect
   actual implementation state
5. **`AGENTS.md` final sync**: complete stack documentation including E1-E5

---

## 2. Files touched

| File | Change |
|------|--------|
| `plan-docs/production-launch-plan.md` | Update all checkboxes to reflect E1-E5 completion, add Render-specific steps |
| `AGENTS.md` | Final sync: update §0 (add Stripe/E5 notes), ensure §4 (env vars) is complete |
| `render.yaml` | **New**: Render Blueprint service definition (optional, for one-click deploy) |

### NOT touched

- `server.js` — no code changes
- `src/` — no code changes
- `package.json` — no script changes needed (build/start already correct)

---

## 3. Detailed design

### 3.1 Render deployment configuration

**Service type**: Web Service (not Static Site — we need Node.js for the backend)

**Build command**:
```
pnpm install && pnpm build
```

**Start command**:
```
node server.js
```

**Environment**:
- `NODE_ENV=production`
- `PORT` — Render sets this automatically (do NOT hardcode 3001)
- `HOST` — set to `0.0.0.0` (Render requires binding to all interfaces)

**Persistent Disk** (for SQLite):
- Mount path: `/var/lib/quizmaster`
- Size: 1 GB (minimum; SQLite is tiny, this is generous)
- `DB_PATH=/var/lib/quizmaster/database.sqlite`

**Health check path**: `/health`

### 3.2 `render.yaml` (optional Blueprint)

```yaml
services:
  - type: web
    name: quizmaster-v2
    runtime: node
    plan: free
    buildCommand: pnpm install && pnpm build
    startCommand: node server.js
    envVars:
      - key: NODE_ENV
        value: production
      - key: HOST
        value: 0.0.0.0
      - key: DB_PATH
        value: /var/lib/quizmaster/database.sqlite
      - key: CLERK_SECRET_KEY
        sync: false
      - key: CLERK_PUBLISHABLE_KEY
        sync: false
      - key: VITE_CLERK_PUBLISHABLE_KEY
        sync: false
      - key: STRIPE_SECRET_KEY
        sync: false
      - key: STRIPE_WEBHOOK_SECRET
        sync: false
      - key: STRIPE_PRICE_ID
        sync: false
      - key: CLIENT_ORIGIN
        sync: false
      - key: ADMIN_USER_IDS
        sync: false
      - key: TRIAL_DAYS
        value: "14"
      - key: DORMANT_DAYS
        value: "14"
    disk:
      mountPath: /var/lib/quizmaster
      sizeGB: 1
```

### 3.3 Env var checklist (deployment reference)

All 13 env vars, grouped by function:

**Core (required)**:
| Var | Description | Example |
|-----|-------------|---------|
| `NODE_ENV` | Environment mode | `production` |
| `HOST` | Bind address | `0.0.0.0` |
| `PORT` | Listen port (Render sets automatically) | `3001` |
| `DB_PATH` | SQLite file path (persistent disk) | `/var/lib/quizmaster/database.sqlite` |

**Clerk auth (optional at runtime)**:
| Var | Description | Source |
|-----|-------------|--------|
| `CLERK_SECRET_KEY` | Backend Clerk SDK key | Clerk dashboard |
| `CLERK_PUBLISHABLE_KEY` | Backend reference (not used in code) | Clerk dashboard |
| `VITE_CLERK_PUBLISHABLE_KEY` | Frontend Clerk key (Vite-exposed) | Clerk dashboard |

**Stripe billing (optional at runtime)**:
| Var | Description | Source |
|-----|-------------|--------|
| `STRIPE_SECRET_KEY` | Stripe API key | Stripe dashboard |
| `STRIPE_WEBHOOK_SECRET` | Webhook endpoint secret | Stripe dashboard (webhooks) |
| `STRIPE_PRICE_ID` | Subscription price ID | Stripe dashboard (products) |
| `CLIENT_ORIGIN` | Frontend URL (CORS + checkout redirect) | `https://<app>.onrender.com` |

**Access control (optional)**:
| Var | Description | Default |
|-----|-------------|---------|
| `ADMIN_USER_IDS` | Comma-separated Clerk userIds for admin role | (empty) |
| `TRIAL_DAYS` | Trial duration in days | `14` |
| `DORMANT_DAYS` | Dormant grace period in days | `14` |

### 3.4 Stripe webhook production URL

After deployment, configure in Stripe dashboard → Webhooks:
```
https://<app-name>.onrender.com/api/webhooks/stripe
```

Events to subscribe to:
- `checkout.session.completed`
- `customer.subscription.updated`
- `customer.subscription.deleted`

### 3.5 `production-launch-plan.md` closure

Update all checkboxes to reflect actual state:

**Already done (pre-E6)**:
- [x] 1.1.1-1.1.4 — Static serving, SPA fallback, /health endpoint
- [x] 1.2.1 — Configurable DB_PATH
- [x] 2.1.1-2.1.2 — pnpm lockfile
- [x] 2.2.2 — engines field
- [x] 2.3.1 — Placeholder env cleanup
- [x] 2.4.1 — database.sqlite gitignored
- [x] CORS — CLIENT_ORIGIN (done in E4)

**New in E6**:
- [ ] 1.3.1 — Add `start:prod` script (or document `node server.js` directly)
- [ ] 2.2.1 — `.nvmrc` with `20`
- [ ] 2.1.3 — corepack enable for pnpm
- [ ] Phase 3 — Render deployment (this plan)
- [ ] Phase 4 — SQLite backup (recommend, not blocking)
- [ ] Phase 5 — CI gate (recommend, not blocking)

### 3.6 `AGENTS.md` final sync

Update §0 and §4 to reflect:
- Stripe billing is wired (E4)
- Quiz composition UX is complete (E5)
- All env vars documented
- Production deployment via Render

---

## 4. Blast radius

- **No code changes**: all changes are docs/config
- **`render.yaml`**: new file, optional (Render can be configured manually)
- **`production-launch-plan.md`**: doc update only
- **`AGENTS.md`**: doc update only

## 5. Verification plan

- `pnpm build`, `pnpm lint`, `pnpm typecheck` — required (should pass unchanged)
- Verify `render.yaml` syntax is valid YAML
- Verify `production-launch-plan.md` checkboxes match actual implementation
- Verify `AGENTS.md` is accurate and complete

## 6. Rollback points

- Single commit. All changes are docs/config — zero code risk.

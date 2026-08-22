# 📘 QuizMaster V2 — Blueprint v5 (A-Z, საბოლოო კონსოლიდაცია)

*სტატუსი: E4.5 დასრულებულია. E6 (Dashboard + Access Gating) მომდევნოა.*

---

## A. დასრულებული (commit-ებული, ვალიდირებული)

| ეტაპი | სტატუსი |
|---|---|
| Docs onboarding, Phase 0 (pnpm), Phase 1 (server unification), Phase 2 (`src/api/` refactor) | ✅ |
| Phase 3 — Clerk Auth | ✅ |
| Phase 3.5 — Dependency Modernization (React 19/Vite 8/Express 5/Router 7) | ✅ |
| Phase 4A — `user_id`-ownership + `subscriptions`-table + `hasAccess()` seam | ✅ |
| Phase 4.5 — Canonical Quiz JSON + Hierarchy (`schema.js`, `domains`-table) | ✅ |
| **E1** — Full Canonical Closure (History, URL-params, dead-code) | ✅ |
| **E2** — Tier/Role Schema + Seam (`requiredTier`, admin/app_user, `hasAccessFor`) | ✅ |
| **E3** — Dormant Period (grace-window, read/write asymmetry) | ✅ |
| **E4** — Stripe Billing (Checkout, webhook, client-paywall) | ✅ |
| **E5** — Quiz-composition UX (Free/Own/Hybrid, 2/3-1/3 ratio) | ✅ |
| **E4.5** — Entitlement Model Refactor (`app_settings`, `expiresAt`, multi-period, quiz-limit) | ✅ |
| **Hotfix** — Trial-paywall-inversion fix (server-authoritative `isCustomContentAllowed`) | ✅ |

**Stack**: React 19, Vite 8, Express 5, react-router-dom 7, Clerk Core 3, Stripe, SQLite, pnpm-only.

**ფუნქციური ბირთვი სრულია**: Guest→Trial→Dormant→Pro, canonical-JSON ყოველგან, tier/role-access-control, billing, quiz-composition.

---

## B. დარჩენილი გზა — production-ready-მდე

### B.1 — გამოვლენილი ხარვეზები (build agent-ის ცალკე ანალიზი, Document 32)

- `/editor`-route-ს route-guard არ აქვს — unauthenticated user ხედავს სრულ editor-UI-ს. (E6-ში)
- `PaywallOverlay` pass-through-ობს, როცა `!isBillingAvailable()`. — **by design** (anonymous/local-first რეჟიმი, AGENTS.md §0); trial-inversion გამოსწორდა hotfix-ით (`fc09c69`). E6-ის dashboard-ის შემდეგ გახდება აქტუალური signed-out users-ისთვის.
- ~~Custom-quiz-ს არანაირი count-ლიმიტი არ აქვს (server-side).~~ ✅ **გასწორებულია** E4.5-ში (`enforceCustomQuizLimit`, default 50, configurable).
- User-ს არანაირი visibility არ აქვს საკუთარ subscription/quota-სტატუსზე. (E6-ში)

### B.2 — ახლად დაფიქსირებული გადაწყვეტილებები

1. **`app_settings`-table** — ✅ E4.5-ში განხორციელდა (key-value cache, admin API, 12 seeded defaults).
2. **Trial/Dormant-period + Subscription-pricing** — ✅ E4.5-ში გადავიდა `app_settings`-ზე (env fallback შენარჩუნებული).
3. **Multi-period subscription** — ✅ E4.5-ში განხორციელდა (checkout `periodId` → `priceId` mapping).
4. **`expiresAt`-based entitlement** — ✅ E4.5-ში განხორციელდა (`expires_at` column + `invoice.payment_succeeded` webhook).
5. **`purchase_type`-ველის დარეზერვება** — ✅ E4.5-ში column დაემატა (`'subscription' | 'one_time'`).
6. **Custom-quiz-count-ლიმიტი** — ✅ E4.5-ში განხორციელდა (`enforceCustomQuizLimit`, default 50).
7. **დამოუკიდებელი `/dashboard`-route** (protected) — ❌ E6-ში.
8. **Home-page auth-gate** — ❌ E6-ში.
9. **Global header** — ❌ E6-ში (dashboard-link).

---

## C. სრული Unit-რუკა, პრიორიტეტების მიხედვით

| # | Unit | შინაარსი | დამოკიდებულება |
|---|---|---|---|
| **E4.5** | **Entitlement Model Refactor** | `app_settings`-table, `expiresAt`-მოდელი, multi-period+pricing, minimal-webhook, `purchase_type`-დარეზერვება | ✅ დასრულებულია |
| **E6** | **Dashboard + Access Gating** | Protected `/dashboard`, Home auth-gate, quiz-count-limit (`app_settings`-ით), `SubscriptionStatus`-component, Header-link | E4.5 |
| **E7** | **Hosting + Governance** | Render-deployment, `render.yaml`, env-checklist, `production-launch-plan.md`-closure, `AGENTS.md`-საბოლოო-sync | E6 |

**დასაბუთება თანმიმდევრობისთვის**: E4.5 (entitlement-საფუძველი) წინ დგას E6-ს (რომელიც `app_settings`-ზეა დამოკიდებული quiz-limit-ისთვის); E7 (hosting) ბოლოს, რადგან საჭიროებს, რომ მთელი ფუნქციონალი უკვე დასრულებული და დატესტილი იყოს, სანამ production-ზე გავიდეთ.

---

## D. Deferred / Future (out of scope ამ Blueprint-ში)

- One-time-purchase UI/checkout-flow + cross-platform (Capacitor/Tauri) native-app — schema-დარეზერვებულია (`purchase_type`), მაგრამ **არ შენდება ახლა**.
- Stripe Customer Portal (`/portal`).
- `FillBlankQuiz.jsx` orphan-route cleanup.
- Content-cleanup abandoned-accounts-ისთვის.
- Admin-dashboard-ის სრული UI (ახლა მხოლოდ minimal allowlist-role-check).
- Tailwind 4 / TypeScript 7 migration.

---

## ▶️ შემდეგი ნაბიჯი

E4.5 დასრულებულია. E6 (Dashboard + Access Gating) მომდევნოა — `/dashboard` დაცული მარშრუტი, Home auth-gate, subscription-status UI, Header dashboard-link.
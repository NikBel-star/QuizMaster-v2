# 📘 QuizMaster V2 — Blueprint v4 (A-Z, კონსოლიდირებული)

*სტატუსი: სრული სურათი განსახილველად — ჯერ არცერთი ახალი Unit არ დაწყებულა (Phase 4B-ის შემდეგ). ეს დოკუმენტი მოიცავს ყველაფერს, რაც აქამდე გადაწყდა.*

---

## A. სად ვართ ფაქტობრივად (დასრულებული, commit-ებული)

| ეტაპი | სტატუსი | Commits |
|---|---|---|
| Docs onboarding | ✅ | `4edd0e8`, `a7c9649` |
| Phase 0 — pnpm tooling | ✅ | `e3dcf8f`, `c34a382` |
| Phase 1 — Server/Build unification | ✅ | `bd30037` |
| Phase 2 — `src/api/` refactor | ✅ | `ea4fadf`, `c8639d8`, `b122930` |
| AGENTS.md sync | ✅ | `4ddf983` |
| Phase 3 — Clerk Auth | ✅ | `98bc02f` |
| Phase 3.5 — Dependency Modernization (React 19/Vite 8/Express 5/Router 7 + cleanup) | ✅ | `68778d6` → `55762b8` |
| **Phase 4A** — `user_id`-ownership + `subscriptions`-table + `hasAccess()` seam | ✅ | (committed, review-დადასტურებული) |
| **Phase 4.5** — Canonical Quiz JSON + Hierarchy (`schema.js`, `domains`-table, `/api/quiz-bank/:slug`) | ✅ (თქვენი ინიციატივით) | `803232f` → `8e9a06a` |
| **Consistency-Audit** | ✅ | ნაპოვნია 2 intentional-gap (History, URL-params) — ახლა **იხურება**, იხ. ქვემოთ |

**Stack**: React 19, Vite 8, Express 5, react-router-dom 7, Clerk Core 3, SQLite (server-authoritative), pnpm-only.

---

## B. ახლად დაფიქსირებული გადაწყვეტილებები (ეს საუბარი)

### B.1 — Full Canonical Consistency (გამონაკლისების გარეშე)

**წესი**: ყოველგან, გამონაკლისის გარეშე — `quiz → categorySlug → level → domainSlug`.

ეს ნიშნავს, რომ ორი აქამდე "განზრახული გამონაკლისი" **იხურება**:
- **`GET /api/history`** — ამჟამად raw `SELECT *` აბრუნებს `difficulty`/`category`/`node_slug`-ს → უნდა გადავიდეს canonical-shape-ზე (`domainSlug`/`level`/`categorySlug`) `normalizeMcqToWire`/`normalizeFillBlankToWire`-ის იმავე პრინციპით.
- **`src/pages/History.jsx`** — შესაბამისად განახლდება (`item.level`/`item.categorySlug`/`item.domainSlug`).
- **URL-params** (`/quiz`, `/results` — `difficulty`, `category`, `node`) — თანდათან გადავა canonical query-param-სახელებზე (`level`, `categorySlug`, `domainSlug`), ძველი alias-ები დარჩება readable-fallback-ად backward-compat-ისთვის.

### B.2 — Tier-მოდელი (`requiredTier`) — ორთოგონალური `source`-თან

```
source: 'builtin' | 'custom'     ← წარმოშობა (bootstrap-seed vs runtime-created)
requiredTier: 'free' | 'trial' | 'pro'   ← წვდომის დონე (ახალი ველი)
```

**წესები**:
- `free` = bootstrap (`source='builtin'`) **+** admin-created (`source='custom'`, `requiredTier='free'`) — ორივე ხელმისაწვდომია ყველასთვის, Guest-ის ჩათვლით.
- `trial`/`pro` = მხოლოდ user-created content (`source='custom'`, `userId=<owner>`), ავტომატურად ტეგირებული owner-ის subscription-სტატუსით — user **ვერ** ირჩევს თვითონ tier-ს.
- Admin-ს შეუძლია `free`-ტეგირებული content-ის დამატება/რედაქტირება ნებისმიერ დროს (დაშბორდიდან, minimal-scope-ით — იხ. B.3).

### B.3 — Role-მოდელი (Admin vs App-user)

```
Clerk userId → role: 'admin' | 'app_user' (default)
```

- **Minimal-scope**: Clerk `userId`-ების **allowlist** (env-ვარი ან SQLite-table, არა სრული RBAC-სისტემა).
- **Admin**: ნებისმიერი `requiredTier`-ის quiz-ის create/edit, `free`-ში დამატება ნებისმიერ დროს.
- **App-user**: მხოლოდ საკუთარი content, ავტომატური tier-assignment.
- **სრული admin-dashboard-UI** — Future-Phase (ახლა მხოლოდ existing routes + role-check).

### B.4 — `hasAccessFor(userId, quiz)` — გაფართოებული entitlement-seam

```
role = getRole(userId)  // admin | app_user | guest

if role === 'admin' → ALLOW (ყოველთვის)
if quiz.requiredTier === 'free' → ALLOW (ყველასთვის, Guest-ის ჩათვლით)
if role === 'guest' (unauthenticated) → BLOCK
if quiz.requiredTier ∈ {'trial','pro'} → hasAccess(userId)  // active trial ან pro ორივეს უხსნის ერთმანეთის content-ს
```

**დაზუსტებული**: `trial` და `pro`-ტეგირებული content ერთმანეთს არ ზღუდავს — ორივე იხსნება `hasAccess()`-ით (ესეიგი, ეს ტეგი ასახავს "ვინ/რომელი სტატუსით შექმნა", არა დამატებით access-barrier-ს pro-სა და trial-user-ს შორის).

### B.5 — Trial → Dormant → Pro გარდამავალი ლოგიკა

```
Trial აქტიური (14 დღე) → custom-content ხელმისაწვდომი
   ↓ ამოიწურა
Dormant period (14 დღე, იგივე ხანგრძლივობა რაც trial)
   ├─ Pro გააქტიურდა dormant-ის განმავლობაში → ძველი trial-content კვლავ ხელმისაწვდომი
   └─ Dormant ამოიწურა Pro-ს გარეშე → content locked (არა წაშლილი)
```

`subscriptions`-schema-ს ემატება: `dormant_ends_at` (ან derived `trial_ends_at + DORMANT_DAYS`), `DORMANT_DAYS=14` env.

### B.6 — Quiz-composition (test-შედგენის ლოგიკა)

**ორი დამოუკიდებელი, მაგრამ ერთმანეთს-გადამფარავი წესი**:

1. **Content-წყარო არჩევანი** (Pro-user, quiz-დაწყებისას): `Free` | `Own` | `Hybrid`.
2. **Type-თანაფარდობა**: შერჩეულ pool-ში **2/3 mcq + 1/3 fill-blank**, გამოთვლილი user-ის მიერ არჩეული საერთო კითხვების რაოდენობიდან. თუ ერთი type-ის საკმარისი კონტენტი არ არსებობს — მეორე ავსებს ნაკლებობას (გრაციული fallback, არა error).

---

## C. Phase 4 — დარჩენილი scope (Stripe, უცვლელი საფუძველი)

Unit 4A უკვე დასრულებულია. დარჩენილი, Blueprint v3-დან უცვლელი:

- **Unit 4B** — `stripe` server-SDK, `POST /api/subscriptions/checkout`, `GET /api/subscriptions`, `POST /api/webhooks/stripe` (raw-body `express.json({verify})`-ით), idempotent webhook-handling.
- **Unit 4C** — Client behavior-shift (auth-branch source-of-truth), minimal paywall-UI.
- **Unit 4D** — Cleanup (`@stripe/react-stripe-js` წაშლა, CORS `CLIENT_ORIGIN`, `.env.example`, `AGENTS.md` sync).

---

## D. Phase 5 — Hosting + Governance (უცვლელი)

Render (single Node + persistent disk), production-launch-plan.md-ის closure.

---

## E. სრული Unit-რუკა, პრიორიტეტების მიხედვით (ჩემი შემოთავაზება)

დასაბუთება თანმიმდევრობისთვის: schema-ცვლილებები (E1-E2) ფუნდამენტია ყველაფრისთვის, რაც შემდეგ მოდის — Stripe-billing (E3) ამ საფუძველზე დგას (`requiredTier`/`hasAccessFor` billing-ის ნაწილია), UX-composition (E4) მოითხოვს, რომ tier/role უკვე არსებობდეს, hosting (E5) ბოლოს.

| # | Unit | შინაარსი | დამოკიდებულება |
|---|---|---|---|
| **E1** | **Full-Canonical-Closure** | History canonical-shape + URL-param canonical-alias | Phase 4.5 (მზადაა) |
| **E2** | **Tier/Role Schema + Seam** | `requiredTier` ველი schema.js/DB-ში, `role`-allowlist, `hasAccessFor()`, admin-guard existing routes-ზე | E1, Phase 4A |
| **E3** | **Dormant-period** | `subscriptions`-schema + `DORMANT_DAYS` ლოგიკა `hasAccessFor()`-ში | E2 |
| **E4** | **Stripe Billing (4B-4D)** | Checkout/webhook/status routes, client-shift, cleanup | E2, E3 (`requiredTier`-ის webhook-ზე assignment) |
| **E5** | **Quiz-composition UX** | Free/Own/Hybrid-selector + 2/3-1/3 ratio-algorithm | E2, E4 (Pro-სტატუსი საჭიროა UI-სთვის) |
| **E6** | **Hosting (Render) + Governance** | Deploy, production-launch-plan closure | E4 |

---

## ▶️ თქვენი დასადასტურებელი

ეს არის **სრული A-Z Blueprint v4**. გთხოვთ:
1. დაადასტუროთ საერთო სურათი/თანმიმდევრობა (E1→E6), ან შესწორება მიუთითოთ.
2. დამტკიცების შემდეგ დავწერ **E1-ის** დეტალურ agent-ინსტრუქციას (plan-doc + Unit-ები), ჩვეულებრივი პროტოკოლით — schema→validation→scope-check→review→commit — და თანმიმდევრობით გავაგრძელებთ E2→E6-მდე.
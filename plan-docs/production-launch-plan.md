---
type: execution
status: active
date: 2026-08-18
validated_by: plan-docs
depends_on: []
tags: [production, deployment, backend, packaging]
---

# QuizMaster V2 — პროდაქშენის გაშვების გეგმა

## Context (მიმდინარე მდგომარეობა)

- აპი: React 18 + Vite 6 SPA `src/`-ში, Express + SQLite ბექენდი `server.js`-ში (port 3001, host 127.0.0.1).
- ყველა ფრონტენდ API ზარი იყენებს **ფარდობით (relative) გზებს** `fetch('/api/...')` (`src/lib/quizData.js`, `fillBlankData.js`, `quizCategories.js`). ეს მუშაობს dev-ში მხოლოდ Vite proxy-ის მეშვეობით (`vite.config.js` → `server.proxy['/api'] → localhost:3001`). **Vite dev proxy პროდაქშენში არ არსებობს.**
- `server.js` ამჟამად **არ ემსახურება** აწყობილ `dist/` ფოლდერს — მას აქვს მხოლოდ `/` (აბრუნებს ტექსტს) და `/api/*` მარშრუტები. ამიტომ ცალპროცესიანი პროდაქშენის გაშვება ჯერ შეუძლებელია.
- არ არსებობს პროდაქშენის start სკრიპტი. `package.json`-ში `"start" = "pnpm run dev"` (concurrently: ბექენდი + Vite dev server). პროდაქშენისთვის არ არის შესაფერისი.
- პაკეტ-მენეჯერის შეუსაბამობა: სკრიპტები იყენებენ `pnpm`, მაგრამ დეპო-ში არის `package-lock.json` (npm) და **არ არის** `pnpm-lock.yaml`.
- `server.js`-ში SQLite-ის გზა დაფიქსირებულია: `path.join(__dirname, 'database.sqlite')`. Env-ით არ კონფიგურდება.
- `.env.local` შეიცავს placeholder მნიშვნელობებს (`VITE_BASE44_APP_ID`, `VITE_BASE44_APP_BASE_URL`), რომლებიც კოდში **არსად არ გამოიყენება** (grep ადასტურებს). უნდა გაიწმინდოს.
- `initializeDB()` იდემპოტენტურია: builtin seed-ები ეშვება მხოლოდ მაშინ, როცა ცხრილები ცარიელია (`seedBuiltInCategories` / `seedBuiltInQuestions` — count-ზე შემოწმებით). ამიტომ DB შეიძლება იყოს git-ის გარეთ და თავისით გაივსოს პირველ გაშვებაზე.
- აპი იყენებს `BrowserRouter`-ს (`src/App.jsx`) → პროდაქშენში საჭიროა **SPA fallback**, რათა deep links (`/history`, `/settings`, `/results`) გადარჩეს refresh-ზე.
- ჰოსტინგის სამიზნე ჯერ გადაწყვეტილი არ არის. DB-ის მონაცემთა შენახვა უნდა იყოს თავსებადი ორივეზე: (a) ლოკალური SQLite მუდმივ დისკზე/ვოლუმზე და (b) მომავალში გარე DB, მაგ. Postgres. მიზანი: მონაცემთა ფენის მოქნილობა.

## Prior Decisions Consulted

- Hosting-ის სამიზნე არჩეული არ არის — გარემოს მიხედვით უნდა იყოს კონფიგურირებული (source: project memory, confidence: 90%)
- DB ინახება git-ის გარეთ და თავისით ითესება პირველ გაშვებაზე (source: code inspection – `seedBuiltIn*` count guard, confidence: 95%)

## Affected Packages

- `quizmaster-v2` (repo root — single package)

## Dependency Plans

- არ არის

---

## Phase 1 — ცალპროცესიანი პროდაქშენის runtime (საჭირო ნებისმიერი ჰოსტისთვის)

**Goal**: Express-მა თვითონვე მოემსახუროს აწყობილ ფრონტენდს, რათა app იყოს ერთ პროცესში.

### 1.1 `server.js` — აწყობილი ფრონტენდის მომსახურება

- [x] 1.1.1 `express.static` დაამატე `dist/`-სთვის (`path.join(__dirname, 'dist')`), მაგრამ მხოლოდ თუ `dist/` არსებობს (შეამოწმე `fs.existsSync`).
- [x] 1.1.2 SPA fallback დაამატე: ყველა არა-`/api` GET მოთხოვნა → `dist/index.html`. გამოიყენე `app.get('*', ...)` **ბოლოს** (api-მარშრუტების შემდეგ).
- [x] 1.1.3 API მარშრუტები დაარეგისტრირე static-სა და catch-all fallback-ის **წინ**, რომ `/api/*` არ ჩაჩრდილოს.
- [x] 1.1.4 დაამატე `/health` ენდპოინტი, რომელიც აბრუნებს `{ ok: true }` (განათავსე API-ბლოკში ან მის წინ).

### 1.2 `server.js` — კონფიგურირებადი DB გზა

- [x] 1.2.1 `initializeDB()`-ში ჩაწერე `const dbPath = process.env.DB_PATH || path.join(__dirname, 'database.sqlite');` და გამოიყენე `open({ filename: dbPath, ... })`.
- [ ] 1.2.2 (შენიშვნა) ეს ქმნის უფსკრულს (seam) მომავალი Data Access Layer-ისთვის Postgres/გარე DB-ზე გადასასვლელად — ლოგიკა იზოლირებული იყოს `db` ცვლადზე.

### 1.3 `package.json` — პროდაქშენის start სკრიპტი

- [ ] 1.3.1 დაამატე: `"start:prod": "NODE_ENV=production node server.js"`.
- [x] 1.3.2 შეინარჩუნე `"start"` როგორც dev-ის ალიასი.

## Phase 2 — Build & packaging

**Goal**: დეპლოი-არტეფაქტების და გარემოს სისუფთავე.

### 2.1 პაკეტ-მენეჯერი

- [x] 2.1.1 რეკომენდაცია: **pnpm** (სკრიპტები უკვე იყენებენ pnpm). წაშალე `package-lock.json` (npm).
- [x] 2.1.2 გაუშვი `pnpm install` რეპო-ს ძირში, რათა გენერირდეს `pnpm-lock.yaml`.
- [ ] 2.1.3 ჰოსტზე, თუ pnpm არ არის წინასწარ დაყენებული, გამოიყენე `corepack enable` (ან `npm i -g pnpm`).

### 2.2 Node-ის ვერსიის დაფიქსირება

- [ ] 2.2.1 შექმენი `.nvmrc` მნიშვნელობით `20` (LTS) — ან ისე, როგორც გამოყენებულია პროდაქშენის ჰოსტზე.
- [x] 2.2.2 `package.json`-ში დაამატე `"engines": { "node": ">=18" }`.

### 2.3 გარემოს გაწმენდა

- [x] 2.3.1 წაშალე placeholder `VITE_BASE44_*` `.env.local`-იდან (ან წაშალე მთლიანი ფაილი, რადგან უკვე `.gitignore`-შია). ფაქტობრივი საიდუმლოები/მნიშვნელობები ცხოვრობს ჰოსტის env-ში (`NODE_ENV`, `PORT`, `DB_PATH`).

### 2.4 `.gitignore`

- [x] 2.4.1 დაამატე `database.sqlite` — DB უნდა იყოს git-ის გარეთ (თვითმთესავია) და ცხოვრობდეს მუდმივ სტორაჟზე.

### Acceptance criteria (Phase 1–2) — გადამოწმების ბრძანებები

- [x] `pnpm install`
- [x] `pnpm build` (აწარმოებს `dist/`)
- [x] `NODE_ENV=production node server.js`
- [x] `curl http://127.0.0.1:3001/` → HTML
- [x] `curl http://127.0.0.1:3001/history` → HTML (SPA fallback)
- [x] `curl http://127.0.0.1:3001/api/history` → JSON
- [x] `curl http://127.0.0.1:3001/health` → `{ok:true}`

## Phase 3 — Deployment (ჰოსტის არჩევანი TBD; ჩაწერე ყველა ვარიანტი)

- [ ] **Option A — VPS (რეკომენდებული, უმარტივესი)**: Node app PM2-ით ან systemd unit-ით; `DB_PATH=/var/lib/quizmaster/database.sqlite` ადგილობრივ მუდმივ დისკზე; HTTPS Caddy/Nginx + Let's Encrypt-ით.
- [ ] **Option B — PaaS (Railway / Render)**: build ბრძანება `pnpm install && pnpm build`, start `pnpm start:prod`; მიამაგრე მუდმივი Volume/Disk და `DB_PATH`-ია მიმართე მასზე.
- [ ] **Option C — გარე Postgres (მოგვიანებით)**: გამოიყენე Phase 1.2-ის seam Data Access Layer-ის მეშვეობით SQLite ↔ Postgres გადასართავად env-კონფიგურაციით.
- [ ] **Common**: HTTPS ტერმინირება ჰოსტზე/load balancer-ზე; `NODE_ENV=production` დაყენება.

## Phase 4 — ოპერაციული გამაგრება (რეკომენდებული)

- [ ] CORS გახადე env-ზე დამოკიდებული (`CLIENT_ORIGIN`), რათა პროდაქშენში შემოიფარგლოს საკუთარი origin-ით (ამჟამად `cors()` სრულად ღიაა).
- [ ] SQLite backup სკრიპტი/cron: მაგ. `sqlite3 "$DB_PATH" ".backup 'backup-$(date +%F).sqlite'"`.
- [ ] API-მოთხოვნების payload-ის ვალიდაცია (ზოგი ენდპოინტი იღებს raw body-ს).

## Phase 5 — CI (სურვილისამებრ)

- [ ] Gate, რომელიც დეპლოამდე უშვებს `pnpm typecheck && pnpm lint && pnpm build` (მაგ. GitHub Actions).

## Full Plan Verification

- [x] `pnpm typecheck` გადის
- [x] `pnpm lint` გადის
- [x] `pnpm build` გადის

## Notes

### Open decisions (რეკომენდაციებით)

- **პაკეტ-მენეჯერი**: pnpm (სკრიპტები უკვე იყენებენ მას).
- **DB git-ში?** არა — გარეთ ინახება + თვითთესვა პირველ გაშვებაზე.
- **SQLite backup**: დასაწყისი — მარტივი backup სკრიპტი VPS-ზე; საჭიროების შემთხვევაში გადადი გარე DB-ზე.
- **მთავარი რეკომენდაცია**: Phase 1 + Phase 2 **არ არის დაბლოკილი** ჰოსტის არჩევანით — გაუშვი ჯერ როგორც ტექნიკური საფუძველი, შემდეგ აირჩიე ჰოსტი და გამოიყენე შესაბამისი Phase 3 ვარიანტი.

## Interrupted
<!-- DO NOT EDIT — set by system if max-steps triggers -->
---
type: execution
status: completed
date: 2026-08-21
validated_by: build-agent
depends_on: [phase-e2-tier-role-plan, phase-04-stripe-billing-plan]
tags: [quiz-composition, content-source, type-ratio, ux, phase-e5]
---

# QuizMaster V2 — Phase E5 Plan: Quiz-composition UX

Goal: add **content-source selection** (`Free | Own | Hybrid`) to the quiz
start screen, and enforce a **2/3 MCQ + 1/3 fill-blank type ratio** in the
composition algorithm — with graceful fallback when one pool is insufficient.

---

## 1. What changes and why

### Current state

`Home.jsx` has 6 controls: domain, difficulty, category, question count,
timer, external toggle. When the user clicks "Start Quiz", `Quiz.jsx` calls
`getQuestions(level, count, category, domainSlug)` from `quizData.js`.
`getQuestions` fetches 4 pools (custom MCQ, builtin MCQ, custom fill-blank,
builtin fill-blank), merges them, filters by difficulty + category, shuffles,
and slices to `count`. There is no source selector and no type-ratio
enforcement.

### New behavior

1. **Content source selector** (Home.jsx, signed-in users only):
   - `Free` — builtin content + admin-created free content
     (`source='builtin'` OR `requiredTier='free'`)
   - `Own` — user's own custom content only
     (`source='custom'`, `userId` matches current user)
   - `Hybrid` — free + own merged (default for signed-in users)
   - Anonymous users: no selector shown (only free content is accessible)

2. **Type ratio** (quizData.js):
   - Target: **2/3 MCQ + 1/3 fill-blank** of total `count`
   - **Count constraint**: `count` must be a multiple of 3 (`count % 3 === 0`)
   - `mcqCount = (count / 3) * 2`, `fillBlankCount = count / 3` — exact, no rounding
   - If one pool has fewer than its target, take all available and fill the
     remainder from the other pool (graceful fallback, never error)
   - Final shuffle before returning

3. **URL param**: `source` param added to quiz URL
   (`/quiz?...&source=free|own|hybrid`)

---

## 2. Files touched

| File | Change |
|------|--------|
| `src/pages/Home.jsx` | Add `contentSource` state + selector UI (signed-in only); change `numQuestions` to multiples-of-3 constraint |
| `src/lib/quizData.js` | New `getQuestionsWithRatio()` orchestrator; `getQuestions()` gains `source` param |
| `src/pages/Quiz.jsx` | Parse `source` URL param, pass to `getQuestions()` |
| `src/lib/i18n.jsx` | New translation keys for source selector labels |
| `src/api/subscriptions.js` | Export `getSubscription()` for Home.jsx to check Pro status |

### NOT touched

- `server.js` — no backend changes; source filtering is client-side
  (the server already returns only the user's own custom content when
  `source=custom` is requested via `getCustomQuestions`)
- `src/api/quiz.js` — existing fetch functions unchanged
- `src/lib/schema.js` — no schema changes

---

## 3. Detailed design

### 3.1 Content source selector (Home.jsx)

**Visibility rule**: only shown when `isAuthEnabled() && isSignedIn()`.
Anonymous users see no selector — they only get free content (builtin +
admin-created free).

**State**:
```js
const [contentSource, setContentSource] = useState('hybrid'); // 'free' | 'own' | 'hybrid'
```

**UI placement**: after the Domain selector, before Difficulty. Uses the
existing `Select` component pattern. Labels:

| Value | Label (en) | Description |
|-------|-----------|-------------|
| `free` | Free content | Built-in quizzes + admin-created free content |
| `own` | My content | Your custom quizzes only |
| `hybrid` | Hybrid | Free + your custom quizzes mixed |

**Pool count integration**: `getQuestionPoolCount()` gains a `source` param
so the "available questions" count reflects the selected source.

**URL param**: added to `handleStart()`:
```js
const params = new URLSearchParams({
  level: difficulty,
  categorySlug: category,
  count: numQuestions,
  timer,
  external: allowExternal,
  domainSlug: resolvedNode,
  source: contentSource, // NEW
});
```

### 3.2 Count constraint: multiples of 3

**Why multiples of 3**: the 2/3-1/3 ratio divides exactly into multiples of 3
with zero rounding: `count=3 → 2 mcq + 1 fb`, `count=6 → 4+2`, `count=9 → 6+3`.
This eliminates rounding complexity entirely.

**UI (Home.jsx)**: replace the current `numQuestions` slider/select with a
dropdown of pre-defined multiples of 3:

```
Options: [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 42, 45]
Upper bound: min(45, totalQuestions rounded down to nearest multiple of 3)
```

**Behavior**:
- Default value: `10` → snapped to `9` (nearest multiple of 3 ≤ 10)
- Dropdown options filtered by availability: only show values ≤ totalQuestions
- If totalQuestions < 3: show [totalQuestions] (degraded, ratio not enforced)
- The last option is always the largest available multiple of 3 ≤ totalQuestions

**Custom-input validation** (see §3.2.1 below).

### 3.2.1 Custom-input validation: UX recommendation

**Recommendation: auto-round with toast notification** (not hard rejection).

Rationale:
- Hard rejection ("Input must be a multiple of 3") creates friction — the user
  typed a number and gets told it's wrong
- Auto-rounding is forgiving: the user sees the value snap to the nearest
  valid multiple and can proceed immediately
- A toast notification explains what happened: "Rounded to 12 (multiple of 3)"

**Implementation**:
```js
const snapToMultipleOf3 = (n) => {
  if (n < 3) return 3;
  return Math.round(n / 3) * 3;
};

// In the onChange handler:
const raw = Number(inputValue);
const snapped = snapToMultipleOf3(raw);
if (snapped !== raw) {
  toast.info(`Rounded to ${snapped} (multiple of 3)`);
}
setNumQuestions(snapped);
```

**Edge cases**:
- Input < 3 → snap to 3
- Input > max available → snap to largest available multiple of 3
- Input is NaN → ignore (keep previous value)

**Alternative considered**: hard rejection with inline error message.
Rejected because it creates a "blocking" UX — the user must fix the input
before proceeding. Auto-rounding is more forgiving and the toast provides
sufficient feedback.

### 3.3 Source-filtered pool fetching (quizData.js)

`getQuestions(level, count, categorySlug, domainSlug, source)`:

The existing 4-pool fetch becomes source-aware:

```
source='free':
  → fetch builtin MCQ + builtin FB + custom MCQ (requiredTier='free') + custom FB (requiredTier='free')
  → in practice: getBuiltInMcqQuestions + getBuiltInFillBlankQuestions + custom questions filtered by requiredTier

source='own':
  → fetch only custom MCQ + custom FB for current user
  → getCustomQuestions + getCustomFillBlankQuestions (server already scopes to userId)

source='hybrid' (default):
  → fetch all pools (current behavior, no filter)
```

**Implementation approach**: reuse existing API functions. The filtering
happens at the quizData.js level, not at the API level:

- `getCustomQuestions()` returns only the user's own content (server-scoped
  after Unit 4A)
- `getBuiltIn*Questions()` returns only builtin content
- For `source='free'`: fetch both builtin + custom, filter custom by
  `requiredTier === 'free'` (admin-created free content)
- For `source='own'`: fetch only custom (builtin excluded)
- For `source='hybrid'`: fetch all (no filter)

### 3.4 Type ratio algorithm (quizData.js)

**New function**: `getQuestionsWithRatio(level, count, categorySlug, domainSlug, source)`

**Precondition**: `count` is a multiple of 3 (enforced by Home.jsx UI).
If called with a non-multiple (backward compat), snap internally:
```js
const safeCount = Math.max(3, Math.round(count / 3) * 3);
```

Pseudo-code:
```
function getQuestionsWithRatio(level, count, categorySlug, domainSlug, source):
  // Snap to multiple of 3 (safety net)
  safeCount = max(3, round(count / 3) * 3)

  mcqTarget = (safeCount / 3) * 2      // exact integer
  fillBlankTarget = safeCount / 3       // exact integer

  // Fetch pools (source-aware)
  [customMcq, builtinMcq, customFb, builtinFb] = fetchPools(source, domainSlug)

  // Filter by difficulty + category + allowed categories
  mcqPool = filter(customMcq + builtinMcq, level, categorySlug, allowedCategories)
  fbPool = filter(customFb + builtinFb, level, categorySlug, allowedCategories)

  // Compose with graceful fallback
  mcqSelected = shuffle(mcqPool).slice(0, mcqTarget)
  fbSelected = shuffle(fbPool).slice(0, fillBlankTarget)

  // Fallback: if MCQ was short, fill remaining slots from FB
  if mcqSelected.length < mcqTarget:
    extraSlots = safeCount - mcqSelected.length
    fbSelected = shuffle(fbPool).slice(0, extraSlots)
    return shuffle(mcqSelected + fbSelected)

  // Fallback: if FB was short, fill remaining slots from MCQ
  if fbSelected.length < fillBlankTarget:
    extraSlots = safeCount - fbSelected.length
    extraMcq = shuffle(mcqPool).slice(mcqSelected.length, mcqSelected.length + extraSlots)
    mcqSelected = [...mcqSelected, ...extraMcq]

  return shuffle(mcqSelected + fbSelected)
```

**Exact ratio table** (no rounding):

| count | MCQ target | FB target |
|-------|-----------|-----------|
| 3 | 2 | 1 |
| 6 | 4 | 2 |
| 9 | 6 | 3 |
| 12 | 8 | 4 |
| 15 | 10 | 5 |
| 18 | 12 | 6 |
| 21 | 14 | 7 |
| 24 | 16 | 8 |
| 27 | 18 | 9 |
| 30 | 20 | 10 |
| 33 | 22 | 11 |
| 36 | 24 | 12 |
| 39 | 26 | 13 |
| 42 | 28 | 14 |
| 45 | 30 | 15 |

**Graceful fallback examples**:
- count=12, MCQ pool has 6, FB pool has 10 → take all 6 MCQ + 6 FB = 12 ✓
- count=12, MCQ pool has 15, FB pool has 2 → take 10 MCQ + 2 FB = 12 ✓
- count=12, MCQ pool has 3, FB pool has 3 → take 3 MCQ + 3 FB = 6 (pool exhausted)
- count=9, MCQ pool has 0, FB pool has 8 → take 0 MCQ + 8 FB = 8 (MCQ empty)

### 3.5 Quiz.jsx integration

Parse `source` URL param and pass to `getQuestions()`:
```js
const source = urlParams.get('source') || 'hybrid';

useEffect(() => {
  getQuestions(difficulty, count, category, nodeSlug, source).then(qs => {
    if (qs.length === 0) { navigate('/'); return; }
    setQuestions(qs);
  });
}, [difficulty, count, category, navigate, nodeSlug, source]);
```

### 3.6 i18n keys

New keys in `src/lib/i18n.jsx`:

```js
en: {
  contentSource: 'Content source',
  freeContent: 'Free content',
  ownContent: 'My content',
  hybridContent: 'Hybrid',
  freeContentDesc: 'Built-in quizzes + admin-created free content',
  ownContentDesc: 'Your custom quizzes only',
  hybridContentDesc: 'Free + your custom quizzes mixed',
  countRounded: (n) => `Rounded to ${n} (multiple of 3)`,
}
```

(Also add ka/ru translations following the existing pattern.)

---

## 4. Integration with existing systems

### 4.1 `hasAccessFor()` / `requiredTier`

The source selector does **not** bypass server-side access checks. It
determines which pool the client draws from:

- `source='free'` → client only requests builtin + `requiredTier='free'`
  content → no access check needed (all public)
- `source='own'` → client only requests custom content → server scopes to
  `userId` (Unit 4A ownership), `hasAccessFor()` still applies on mutations
- `source='hybrid'` → client requests all pools → `requiredTier` filtering
  happens at the composition level (custom content with `requiredTier != 'free'`
  is only included if the user has access)

**Important**: for `source='hybrid'`, custom content with `requiredTier != 'free'`
should still be included in the pool (the user created it and owns it). The
`requiredTier` field is informational — it tags the content's access level but
doesn't prevent the owner from using their own content. Server-side access
checks only apply on mutations (create/edit/delete), not on reads.

### 4.2 `getQuestionPoolCount()` / `getCategoryQuestionCounts()`

Both functions gain a `source` param to return accurate counts for the
selected source. This ensures the Home.jsx "available questions" counter
reflects the selected source.

---

## 5. Blast radius

- **Home.jsx**: new state + selector UI; `numQuestions` changes to multiples-of-3 constraint with auto-rounding
- **quizData.js**: `getQuestions()` gains optional `source` param (backward-compatible
  default `'hybrid'`); new `getQuestionsWithRatio()` replaces direct `getQuestions()`
  calls in Quiz.jsx
- **Quiz.jsx**: one new URL param parse + pass-through
- **Anonymous mode**: completely unaffected (no selector shown, default `source='hybrid'`
  gives same behavior as today)
- **No server changes**: all composition logic is client-side

## 6. Verification plan

Per-unit checks:

- `pnpm build`, `pnpm lint`, `pnpm typecheck` — required after every unit

**Manual smoke tests**:

1. Anonymous user: no source selector shown, quiz works as before
2. Signed-in user, `source='free'`: only builtin + admin-free content in pool
3. Signed-in user, `source='own'`: only user's custom content in pool
4. Signed-in user, `source='hybrid'`: all content merged
5. Type ratio: count=12 → 8 MCQ + 4 FB (exact, no rounding)
6. Fallback: small MCQ pool → FB fills the gap
7. Pool exhausted: total < count → returns what's available
8. Pool count updates when source changes (Home.jsx counter)
9. Backward compat: existing quiz URLs without `source` param → default `hybrid`
10. Count validation: input 10 → snaps to 9, toast shown
11. Count validation: input 14 → snaps to 15, toast shown
12. Count validation: input 2 → snaps to 3, toast shown

## 7. Rollback points

- Per Unit, one commit. Each change is self-contained:
  - Home.jsx selector (UI-only, no composition logic change)
  - quizData.js ratio algorithm (composition-only, URL param optional)
  - Quiz.jsx integration (wires URL param to composition)
  - i18n keys (no logic change)

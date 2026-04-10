# 🛠 Phase 5 — Remaining Improvements & Implementation Plan

## Project Context

Phase 4 has been fully implemented (22 items across 4 sprints, 12 commits). The codebase is now in good shape with:
- Working prediction wizard with R32 placeholder resolution, penalty handling, searchable player combobox
- Sub-component architecture for the wizard (7 files)
- Loading skeletons, error boundaries, shared constants
- Auth guards on all server actions
- Clean dependencies and no debug endpoints

This document covers everything remaining from a comprehensive codebase audit.

---

## 🔴 P0 — Critical Gaps (App won't work fully without these)

### DATA-1: No seed data for players

**Problem**: The `prisma/seed.ts` creates 48 teams and 104 matches but **zero players**. The `Player` model exists in the schema and the prediction wizard's Tournament Step (step 18) uses a `PlayerCombobox` to pick Golden Boot and Golden Ball winners. Without players, the combobox renders empty and users can't make tournament award predictions.

**Impact**: Tournament predictions (worth 5+5 points each) are completely non-functional.

**Fix Plan**:
1. Add player data to `prisma/seed.ts`. Each of the 48 teams has ~26 players in a World Cup squad, totaling ~1,248 players. Use the official FIFA 2026 squad lists when available, or use current national team rosters as placeholder data.
2. Structure: `{ name, position (GK/DEF/MID/FWD), number, teamCode }` per player
3. Upsert players after teams are created, keyed on `teamId + number` (or name + teamId)
4. Consider: create a separate `prisma/players.ts` data file to keep seed.ts clean, then import into seed.ts

**Data sources**: FIFA official squad lists, transfermarkt.com, or a football API

**Files to modify/create**:
- `prisma/seed.ts` — add player seeding loop
- Optionally create `prisma/data/players.json` or `prisma/players.ts` for the raw data

**Complexity**: Medium (mostly data entry, ~1,200 records). Consider scripting the data fetch.

---

### SCORING-1: Tournament predictions never get scored

**Problem**: The `scoring-engine.ts` has functions for scoring match predictions, group positions, and advancement predictions — but there is **no `scoreTournamentPredictions()`** function. The `TournamentPrediction` records (CHAMPION, GOLDEN_BOOT, GOLDEN_BALL) are stored with `pointsEarned: 0` and never updated.

The scoring rules exist in seed data:
```
CHAMPION = 10 points
GOLDEN_BOOT = 5 points
GOLDEN_BALL = 5 points
```

**Impact**: 20 potential points (10+5+5) per user are never awarded.

**Fix Plan**:
1. Add `scoreTournamentPredictions(competitionId: string)` to `src/lib/scoring-engine.ts`:
   - **CHAMPION**: Find the Final match. If it has a result, determine the winner (considering penalties). Compare against each user's CHAMPION prediction `teamId`.
   - **GOLDEN_BOOT**: Query the `Goal` model grouped by `playerId`, sum goals (excluding OWN_GOAL type), find the top scorer. Compare against each user's GOLDEN_BOOT prediction `playerId`. *Note: this requires match results + goals to be entered by admin.*
   - **GOLDEN_BALL**: This is an official FIFA award, not derivable from match data. Two options:
     a. Add an admin action `setTournamentAwardWinner(type, playerId)` that stores the official winner somewhere (e.g., a new `TournamentResult` model or a field on `Competition`)
     b. Skip scoring GOLDEN_BALL automatically and let admin manually award points
2. Wire `scoreTournamentPredictions()` into `scoreAllForCompetition()`

**Schema consideration**: May need a `TournamentResult` model to store official award winners:
```prisma
model TournamentResult {
  id            String                   @id @default(cuid())
  competitionId String
  competition   Competition              @relation(...)
  type          TournamentPredictionType
  teamId        String?
  playerId      String?
  @@unique([competitionId, type])
}
```

**Files to modify**:
- `src/lib/scoring-engine.ts` — add `scoreTournamentPredictions()`
- `prisma/schema.prisma` — potentially add `TournamentResult` model
- `src/app/poll/admin/actions.ts` — add `setTournamentResultAction()`
- Admin UI page for setting tournament results

**Complexity**: Medium-High.

---

## 🟠 P1 — Important Functional Issues

### AUTH-FORMS-1: Login/signup form components use hardcoded styles

**Problem**: While Phase 4 updated the page containers (`login/page.tsx`, `signup/page.tsx`) to use shadcn theme tokens (`bg-background`, `Card` component), the **form components themselves** still use:

In `src/components/auth/login-form.tsx`:
```tsx
<label className="text-sm font-medium text-zinc-700">
<input className="h-11 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none ring-2 ring-transparent focus:ring-black/10" />
<button className="h-11 rounded-lg bg-black text-sm font-semibold text-white transition hover:bg-zinc-900">
```

Same in `src/components/auth/signup-form.tsx`.

**Impact**: Forms look broken in dark mode. Inputs are invisible (white bg on dark background), buttons don't match the design system.

**Fix Plan**:
1. In `login-form.tsx`:
   - Replace `<label>` with shadcn `<Label>`
   - Replace `<input>` with shadcn `<Input>` component
   - Replace `<button type="submit">` with shadcn `<Button>` (default variant)
   - Replace Google button with `<Button variant="outline">`
   - Remove all hardcoded zinc color classes
2. Same changes in `signup-form.tsx`
3. Remove the "Forgot Password" / "Coming soon" placeholder text from login form (or implement it)

**Files to modify**:
- `src/components/auth/login-form.tsx`
- `src/components/auth/signup-form.tsx`

**Complexity**: Low.

---

### SCORING-2: Scoring engine duplicates standings computation

**Problem**: `src/lib/scoring-engine.ts` has its own private `computeGroupStandings()` function (~50 lines) and `sortByStandingCriteria()` that are nearly identical to `computeGroupStandingsFromScores()` in `prediction-utils.ts`. The only difference is the scoring engine accepts nullable Prisma results (`homeScore: number | null`).

**Fix Plan**:
1. Create an adapter in `scoring-engine.ts` that filters out null-score matches and converts to `MatchScore[]` format
2. Import and delegate to `computeGroupStandingsFromScores()` from `prediction-utils.ts`
3. Remove the private `computeGroupStandings()`, `sortByStandingCriteria()`, and `TeamGroupStats` interface from scoring-engine
4. Keep `computeR32Teams()` in scoring-engine since it returns `Set<string>` (different from `deriveR32Teams()` which returns `string[]`)

**Files to modify**:
- `src/lib/scoring-engine.ts` — replace private functions with shared imports

**Complexity**: Low.

---

## 🟡 P2 — Security & Robustness

### SEC-1: Missing auth guards on remaining data-fetching actions

**Problem**: Several server actions in `src/app/poll/actions.ts` lack `requireAuth()`:
- `getMatchesAction()` — no auth check
- `getTeamsAction()` — no auth check
- `getPlayersAction()` — no auth check
- `getTodayMatchesAction()` — no auth check

While these return non-sensitive data and are only called from auth-guarded pages, they are publicly callable endpoints.

**Fix Plan**:
Add `await requireAuth()` at the start of each function. These are all called from pages inside the `/poll` layout which already checks auth, so this is defense-in-depth.

**Note**: `getMatchesAction` and `getTeamsAction` are also called from `predict/page.tsx` which uses `auth()` directly. Since we're adding `requireAuth()` to these actions, the page's own auth check becomes redundant (covered by both the layout guard and the action guards).

**Files to modify**:
- `src/app/poll/actions.ts` — add `requireAuth()` to 4 functions

**Complexity**: Trivial.

---

### SEC-2: Predict page uses raw `auth()` instead of `requireAuth()`

**Problem**: `src/app/poll/leagues/[leagueId]/predict/page.tsx` calls `auth()` directly and manually checks `session?.user?.id`, then redirects to `/login`. This is redundant since:
1. The parent `/poll` layout already redirects unauthenticated users
2. The pattern is inconsistent with other pages that use `requireAuth()`

**Fix Plan**:
Replace `auth()` + manual check with `requireAuth()` from `auth-utils.ts`. Wrap in try/catch to redirect on "Unauthorized" error.

**Files to modify**:
- `src/app/poll/leagues/[leagueId]/predict/page.tsx`

**Complexity**: Trivial.

---

## 🟢 P3 — UX Improvements

### UX-9: No custom 404 page

**Problem**: When `notFound()` is called (league not found, prediction not found), Next.js shows the default 404 page. This is jarring and doesn't match the app's design.

**Fix Plan**:
1. Create `src/app/not-found.tsx` — global 404 page with "Go to Dashboard" link
2. Optionally create `src/app/poll/not-found.tsx` — poll-specific 404 that shows within the poll layout

**Files to create**:
- `src/app/not-found.tsx`

**Complexity**: Low.

---

### UX-10: LeaveLeagueButton doesn't receive league name

**Problem**: In Phase 4, we added a `leagueName` optional prop to `LeaveLeagueButton` for the confirmation dialog. However, `src/app/poll/leagues/[leagueId]/page.tsx` still calls:
```tsx
<LeaveLeagueButton leagueId={leagueId} />
```
without passing `leagueName={league.name}`. The dialog shows "this league" instead of the actual name.

**Fix Plan**:
```tsx
<LeaveLeagueButton leagueId={leagueId} leagueName={league.name} />
```

**Files to modify**:
- `src/app/poll/leagues/[leagueId]/page.tsx` — add `leagueName` prop

**Complexity**: Trivial.

---

### UX-11: Matches page has shadowed local variable

**Problem**: After Phase 4's ARCH-2, `matches/page.tsx` imports `KNOCKOUT_STAGES` from constants but still has a local:
```tsx
const knockoutStages = ["ROUND_OF_32", "ROUND_OF_16", "QUARTER_FINAL", "SEMI_FINAL", "THIRD_PLACE", "FINAL"];
```
This shadows the imported constant. The imported `KNOCKOUT_STAGES` is a `readonly` tuple, while the local one is a mutable array — they have the same values but it's confusing.

**Fix Plan**:
Remove the local `knockoutStages` and use the imported `KNOCKOUT_STAGES` in the knockout tab's `.map()`.

**Files to modify**:
- `src/app/poll/matches/page.tsx` — remove local variable, use import

**Complexity**: Trivial.

---

### UX-12: Admin "Rescore All" not wired into UI

**Problem**: `rescoreCompetitionAction` exists in `src/app/poll/admin/actions.ts` but is not exposed in any admin UI component. The `competition-controls.tsx` component handles lock/unlock but doesn't have a "Rescore All Predictions" button.

**Fix Plan**:
Add a "Rescore All" button to `src/components/admin/competition-controls.tsx` that calls `rescoreCompetitionAction` and shows the number of updated predictions in a toast.

**Files to modify**:
- `src/components/admin/competition-controls.tsx`

**Complexity**: Low.

---

### UX-13: Admin needs a "Goals" management interface

**Problem**: The schema has `Goal` and `MatchLineup` models but there's no admin UI to enter goals for matches. Goals are needed for:
- Golden Boot scoring (top goal scorer)
- Potential future features (match detail views, goal scorers in match results)

**Fix Plan**:
1. Create `src/app/poll/admin/goals/page.tsx` — admin page to enter goals for completed matches
2. Create `src/components/admin/enter-goals-form.tsx` — form component with match selector, player selector (filtered by match teams), minute, goal type (NORMAL/OWN_GOAL/PENALTY/PENALTY_SHOOTOUT)
3. Create `enterGoalAction` in `src/app/poll/admin/actions.ts`
4. Add "Goals" link to admin navigation

**Files to create/modify**:
- `src/app/poll/admin/goals/page.tsx` — new page
- `src/components/admin/enter-goals-form.tsx` — new component
- `src/app/poll/admin/actions.ts` — add `enterGoalAction`, `deleteGoalAction`
- `src/app/poll/admin/page.tsx` — add Goals card/link
- `src/lib/validation/admin.ts` — add goal validation schema

**Complexity**: Medium.

---

## 🔵 P4 — Developer Experience

### DX-1: Missing `@types/bcryptjs`

**Problem**: `bcryptjs` is used in `src/app/poll/leagues/actions.ts` but `@types/bcryptjs` is not in devDependencies. Depending on the bcryptjs version (v3+), types may be bundled — but if not, this could cause TypeScript errors.

**Fix Plan**:
```bash
npm install --save-dev @types/bcryptjs
```
Or verify that `bcryptjs@3.x` bundles its own types.

**Complexity**: Trivial.

---

### DX-2: No `.env.example` file

**Problem**: The project requires several environment variables (DATABASE_URL, DIRECT_URL, NEXTAUTH_SECRET, NEXTAUTH_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET) but there's no `.env.example` to document them.

**Fix Plan**:
Create `.env.example` with all required variables and placeholder values.

**Complexity**: Trivial.

---

### DX-3: No README update for Phase 3-4 features

**Problem**: The README likely still describes the initial setup but doesn't document the full feature set (wizard, leagues, predictions, admin, scoring).

**Fix Plan**:
Update README with:
- Feature overview
- Setup instructions (including `npx prisma db seed`)
- Architecture overview
- Environment variables needed

**Complexity**: Low.

---

## Implementation Order

### Sprint 1 — Data & Scoring (Critical gaps)
1. **DATA-1**: Seed player data (~1,200 players)
2. **SCORING-1**: Implement `scoreTournamentPredictions()`
3. **SCORING-2**: Deduplicate standings computation in scoring engine

### Sprint 2 — Auth Forms & Security
4. **AUTH-FORMS-1**: Replace raw inputs with shadcn components in login/signup forms
5. **SEC-1**: Add auth guards to remaining data actions
6. **SEC-2**: Use `requireAuth()` in predict page

### Sprint 3 — UX Polish
7. **UX-9**: Custom 404 page
8. **UX-10**: Pass `leagueName` to LeaveLeagueButton
9. **UX-11**: Remove shadowed `knockoutStages` variable
10. **UX-12**: Wire "Rescore All" button into admin UI

### Sprint 4 — Admin & DX
11. **UX-13**: Goals management admin interface
12. **DX-1**: Fix bcryptjs types
13. **DX-2**: Create `.env.example`
14. **DX-3**: Update README

---

## File Index (all files relevant to Phase 5 changes)

```
prisma/
├── seed.ts                          ← DATA-1 (add player seeding)
├── schema.prisma                    ← SCORING-1 (potentially add TournamentResult)
├── data/
│   └── players.json                 ← NEW (DATA-1: player data)
src/
├── lib/
│   └── scoring-engine.ts            ← SCORING-1, SCORING-2
├── components/
│   ├── auth/
│   │   ├── login-form.tsx           ← AUTH-FORMS-1
│   │   └── signup-form.tsx          ← AUTH-FORMS-1
│   └── admin/
│       ├── competition-controls.tsx  ← UX-12
│       └── enter-goals-form.tsx     ← NEW (UX-13)
├── app/
│   ├── not-found.tsx                ← NEW (UX-9)
│   ├── poll/
│   │   ├── actions.ts               ← SEC-1
│   │   ├── matches/
│   │   │   └── page.tsx             ← UX-11
│   │   ├── leagues/
│   │   │   └── [leagueId]/
│   │   │       ├── page.tsx         ← UX-10
│   │   │       └── predict/
│   │   │           └── page.tsx     ← SEC-2
│   │   └── admin/
│   │       ├── actions.ts           ← SCORING-1 (tournament result action), UX-13
│   │       └── goals/
│   │           └── page.tsx         ← NEW (UX-13)
│   ├── login/page.tsx               ← already done in Phase 4
│   └── signup/page.tsx              ← already done in Phase 4
├── .env.example                     ← NEW (DX-2)
└── README.md                        ← DX-3
```

---

## Dependency Graph

```
DATA-1 (seed players) ──→ SCORING-1 (tournament scoring needs players + goals)
                          UX-13 (goals admin needs player data)

SCORING-2 ──→ independent (can be done anytime)

AUTH-FORMS-1 ──→ independent
SEC-1, SEC-2 ──→ independent

UX-9, UX-10, UX-11, UX-12 ──→ all independent
UX-13 ──→ depends on DATA-1 (needs players to exist)

DX-1, DX-2, DX-3 ──→ all independent
```

---

## Estimated Effort

| Sprint | Items | Est. Effort |
|--------|-------|-------------|
| Sprint 1 | DATA-1, SCORING-1, SCORING-2 | ~6h |
| Sprint 2 | AUTH-FORMS-1, SEC-1, SEC-2 | ~1.5h |
| Sprint 3 | UX-9, UX-10, UX-11, UX-12 | ~1.5h |
| Sprint 4 | UX-13, DX-1, DX-2, DX-3 | ~4h |
| **Total** | **14 items** | **~13h** |

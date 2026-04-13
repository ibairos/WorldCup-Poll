# i18n Migration Plan — WorldCup-Poll

## Overview

- **Library**: `next-intl` (v4+)
- **Locales**: `es` (Spanish, default), `en` (English), `eu` (Euskara)
- **Routing**: URL prefix (`/es/poll`, `/en/poll`, `/eu/poll`); default locale (`es`) hides prefix
- **Scope**: All UI strings + server action error codes

---

## 1. Infrastructure

### 1.1 Install

```bash
npm install next-intl
```

### 1.2 `src/i18n/routing.ts`

```ts
import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["es", "en", "eu"],
  defaultLocale: "es",
});
```

### 1.3 `src/i18n/navigation.ts`

```ts
import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

export const { Link, redirect, usePathname, useRouter, getPathname } =
  createNavigation(routing);
```

### 1.4 `src/i18n/request.ts`

```ts
import { getRequestConfig } from "next-intl/server";
import { hasLocale } from "next-intl";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
```

### 1.5 `next.config.ts`

```ts
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  output: "standalone",
  // ... rest of existing config
};

export default withNextIntl(nextConfig);
```

### 1.6 `src/middleware.ts`

```ts
import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";

const intlMiddleware = createMiddleware(routing);

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Let next-intl handle locale routing
  const response = intlMiddleware(req);

  // Add no-cache headers for login/signup pages
  if (pathname.includes("/login") || pathname.includes("/signup")) {
    response.headers.set("Cache-Control", "no-store, max-age=0, must-revalidate");
  }

  return response;
}

export const config = {
  matcher: ["/", "/(es|en|eu)/:path*"],
};
```

---

## 2. Directory Structure

Move all routes under `src/app/[locale]/`:

```
src/app/
├── [locale]/
│   ├── layout.tsx            ← root layout (with NextIntlClientProvider)
│   ├── page.tsx              ← home
│   ├── not-found.tsx
│   ├── login/
│   │   ├── actions.ts
│   │   └── page.tsx
│   ├── signup/
│   │   ├── actions.ts
│   │   └── page.tsx
│   └── poll/
│       ├── actions.ts
│       ├── auth-actions.ts
│       ├── competition-actions.ts
│       ├── match-actions.ts
│       ├── team-actions.ts
│       ├── error.tsx
│       ├── layout.tsx
│       ├── loading.tsx
│       ├── page.tsx
│       ├── admin/
│       │   ├── actions.ts
│       │   ├── layout.tsx
│       │   ├── loading.tsx
│       │   ├── page.tsx
│       │   ├── competition/
│       │   ├── goals/
│       │   ├── leagues/
│       │   ├── results/
│       │   └── tournament/
│       ├── leaderboard/
│       │   ├── actions.ts
│       │   ├── loading.tsx
│       │   └── page.tsx
│       ├── leagues/
│       │   ├── actions.ts
│       │   ├── loading.tsx
│       │   ├── page.tsx
│       │   └── [leagueId]/
│       │       ├── loading.tsx
│       │       ├── page.tsx
│       │       ├── predict/
│       │       └── predictions/
│       ├── matches/
│       │   ├── loading.tsx
│       │   └── page.tsx
│       └── predictions/
│           └── actions.ts
├── favicon.ico
├── globals.css
└── api/
    └── auth/
        └── [...nextauth]/
```

**Files that stay outside `[locale]/`**: `favicon.ico`, `globals.css`, `api/`

---

## 3. Message File Structure

### Namespaces

```json
{
  "common": { /* shared UI strings */ },
  "metadata": { /* page titles, descriptions */ },
  "nav": { /* navigation labels */ },
  "home": { /* landing page */ },
  "auth": { /* login, signup, OAuth */ },
  "dashboard": { /* dashboard page */ },
  "leagues": { /* leagues list, detail, join, leave */ },
  "leaderboard": { /* leaderboard page */ },
  "matches": { /* matches page */ },
  "wizard": { /* prediction wizard */ },
  "predictions": { /* view prediction page */ },
  "admin": { /* all admin pages */ },
  "errors": { /* error pages + action error codes */ },
  "stages": { /* stage labels */ },
  "tournaments": { /* tournament prediction labels */ },
  "goals": { /* goal type labels */ }
}
```

### Full String Inventory — `messages/en.json`

```json
{
  "common": {
    "appName": "WC 2026 Poll",
    "signOut": "Sign out",
    "cancel": "Cancel",
    "tryAgain": "Try Again",
    "view": "View",
    "save": "Save",
    "tbd": "TBD",
    "vs": "vs",
    "pts": "{points} pts",
    "members": "{count} members",
    "more": "+{count} more",
    "viewAll": "View all",
    "previous": "Previous",
    "next": "Next",
    "you": "You",
    "submitted": "Submitted",
    "loading": "Loading…",
    "filled": "{count}/{total} filled",
    "pen": "pen",
    "onPens": "({team} on pens)"
  },
  "metadata": {
    "title": "2026 World Cup Poll",
    "description": "Predict all 104 matches of the 2026 FIFA World Cup and compete with friends"
  },
  "nav": {
    "dashboard": "Dashboard",
    "leagues": "Leagues",
    "matches": "Matches",
    "leaderboard": "Leaderboard",
    "admin": "Admin",
    "openNavigation": "Open navigation",
    "closeNavigation": "Close navigation"
  },
  "home": {
    "description": "Predict all 104 matches of the 2026 FIFA World Cup and compete with your friends to see who knows football best.",
    "getStarted": "Get Started",
    "enterPoll": "Enter Poll",
    "signUp": "Sign Up"
  },
  "auth": {
    "welcomeBack": "Welcome back",
    "signInDescription": "Sign in to manage your World Cup polls.",
    "needAccount": "Need an account?",
    "signUpLink": "Sign up",
    "createAccount": "Create your account",
    "joinDescription": "Join World Cup polls in seconds.",
    "alreadyHaveAccount": "Already have an account?",
    "signInLink": "Sign in",
    "signIn": "Sign In",
    "createAccountButton": "Create Account",
    "continueWithGoogle": "Continue with Google",
    "email": "Email",
    "password": "Password",
    "confirmPassword": "Confirm Password",
    "name": "Name",
    "validationError": "Please enter a valid email and password.",
    "signupValidationError": "Please enter valid sign up details.",
    "googleNotVerified": "Google account email is not verified.",
    "oauthNotLinked": "Use the same sign-in method you used originally.",
    "authFailed": "Authentication failed. Please try again.",
    "invalidCredentials": "Invalid credentials."
  },
  "dashboard": {
    "title": "Dashboard",
    "welcome": "Welcome to the 2026 FIFA World Cup prediction poll.",
    "noCompetition": "No competition has been set up yet. Contact an admin to get started.",
    "predictionsLocked": "Predictions Locked",
    "predictionsOpen": "Predictions Open",
    "todayMatches": "Today's Matches",
    "noMatchesToday": "No matches scheduled for today.",
    "myLeagues": "My Leagues",
    "noLeaguesYet": "You haven't joined any leagues yet.",
    "browseLeagues": "Browse Leagues",
    "globalLeaderboard": "Global Leaderboard",
    "top5": "Top 5",
    "noPredictionsYet": "No predictions submitted yet.",
    "fullLeaderboard": "Full leaderboard",
    "yourPredictions": "Your Predictions",
    "choosePredictionLeague": "Choose a league to make or edit your predictions.",
    "editHint": "Leagues with ✓ already have submitted predictions. Click to edit them."
  },
  "leagues": {
    "title": "Leagues",
    "subtitle": "Join a league and start making your predictions.",
    "myLeagues": "My Leagues",
    "noLeaguesJoined": "You haven't joined any leagues yet. Browse below to join one.",
    "viewLeague": "View League",
    "joinLeague": "Join a League",
    "noLeaguesCreated": "No leagues have been created yet. Ask an admin to create one.",
    "alreadyInAll": "You are already a member of all available leagues.",
    "displayName": "Display Name",
    "displayNamePlaceholder": "Your name in this league",
    "leaguePassword": "League Password",
    "leaguePasswordPlaceholder": "Password for {league}",
    "joining": "Joining…",
    "joinLeagueButton": "Join League",
    "joinedSuccess": "Joined {league}!",
    "joinedSuccessMessage": "Joined successfully! Refreshing…",
    "playingAs": "{count} members · Playing as {name}",
    "notAMember": "Not a Member",
    "notAMemberDescription": "You are not a member of this league.",
    "leaveLeague": "Leave League",
    "leaveLeagueTitle": "Leave league?",
    "leaveLeagueDescription": "Are you sure you want to leave {league}?",
    "leaveLeagueWarning": "All your predictions for this league will be permanently deleted.",
    "leaving": "Leaving…",
    "leftSuccess": "Left {league}.",
    "makePredictions": "Make Predictions",
    "leaderboard": "Leaderboard",
    "rankingsFor": "Rankings for {competition}",
    "player": "Player",
    "role": "Role",
    "points": "Points"
  },
  "leaderboard": {
    "title": "Leaderboard",
    "subtitle": "Global rankings for {competition}.",
    "globalRankings": "Global Rankings",
    "uniquePlayers": "{count} unique players · Showing each player's best prediction across all leagues",
    "noPredictions": "No predictions have been submitted yet.",
    "rank": "#",
    "player": "Player",
    "league": "League",
    "points": "Points"
  },
  "matches": {
    "title": "Matches",
    "subtitle": "Full tournament schedule and results for {competition}.",
    "groupStage": "Group Stage",
    "knockout": "Knockout",
    "group": "Group {letter}",
    "groupStandings": "Group Standings",
    "team": "Team",
    "p": "P",
    "gd": "GD",
    "gf": "GF"
  },
  "wizard": {
    "step": "Step {current}/{total}: {label}",
    "autoSaved": "Your progress is auto-saved locally in your browser.",
    "groupStandings": "Group {letter} Standings",
    "pts": "Pts",
    "qualifiedTop2": "Qualified (Top 2)",
    "potentialThird": "Potential 3rd (Best 8)",
    "cantDetermineYet": "Some matches can't be determined yet. Complete the group stage predictions first.",
    "teamsNotDetermined": "Teams not yet determined. Adjust group predictions to resolve this match.",
    "drawWhoAdvances": "Draw — who advances on penalties?",
    "final": "Final",
    "thirdPlace": "3rd Place",
    "championAuto": "Champion (auto-derived from Final)",
    "goldenBoot": "Golden Boot (Top Scorer)",
    "goldenBall": "Golden Ball (Best Player)",
    "searchPlayer": "Search for a player...",
    "searchPlayerOrTeam": "Search player or team...",
    "noPlayerFound": "No player found.",
    "predictionSummary": "Prediction Summary",
    "groupStageMatches": "Group stage matches",
    "knockoutMatches": "Knockout matches",
    "champion": "Champion",
    "goldenBootLabel": "Golden Boot",
    "goldenBallLabel": "Golden Ball",
    "notSelected": "Not selected",
    "incomplete": "Incomplete:",
    "incompleteDetail": "{remaining} of {total} matches still need scores. Fill in all match predictions before submitting.",
    "penaltyPicksNeeded": "Penalty picks needed:",
    "penaltyPicksDetail": "{count} knockout {count, plural, one {match is} other {matches are}} drawn but no penalty winner has been selected. Go back and pick who advances.",
    "completeToSubmit": "Complete all matches to submit ({count}/{total})",
    "pickPenaltyWinners": "Pick penalty winners for {count} drawn {count, plural, one {match} other {matches}}",
    "submitAllPredictions": "Submit All Predictions",
    "submitting": "Submitting…",
    "submitSuccess": "Predictions submitted successfully!",
    "groupA": "Group A",
    "groupB": "Group B",
    "groupC": "Group C",
    "groupD": "Group D",
    "groupE": "Group E",
    "groupF": "Group F",
    "groupG": "Group G",
    "groupH": "Group H",
    "groupI": "Group I",
    "groupJ": "Group J",
    "groupK": "Group K",
    "groupL": "Group L",
    "roundOf32": "Round of 32",
    "roundOf16": "Round of 16",
    "quarterFinals": "Quarter-Finals",
    "semiFinals": "Semi-Finals",
    "thirdPlaceAndFinal": "3rd Place & Final",
    "tournamentAwards": "Tournament Awards",
    "reviewAndSubmit": "Review & Submit"
  },
  "predictions": {
    "title": "{name}'s Predictions",
    "totalPoints": "{points} total points",
    "tournamentAwards": "Tournament Awards",
    "advancementPredictions": "Advancement Predictions",
    "advancementDescription": "Teams predicted to reach each knockout stage",
    "teams": "{count} teams",
    "groupStandings": "Group Standings Predictions",
    "groupMatchPredictions": "Group Match Predictions",
    "matchCount": "{count} matches",
    "knockoutMatchPredictions": "Knockout Match Predictions",
    "stage": "Stage",
    "prediction": "Prediction",
    "makePredictions": "Make Your Predictions",
    "makePredictionsSubtitle": "Predict all 104 match scores and tournament awards.",
    "notMemberPredict": "You must be a member of this league to make predictions.",
    "browseLeagues": "Browse Leagues"
  },
  "admin": {
    "title": "Admin",
    "subtitle": "Manage competitions, leagues, and match results.",
    "matchResults": "Match Results",
    "matchResultsDescription": "Enter scores for completed matches. Auto-triggers scoring.",
    "enterResults": "Enter Results",
    "leaguesTitle": "Leagues",
    "leaguesDescription": "Create new leagues for users to join.",
    "manageLeagues": "Manage Leagues",
    "competitionTitle": "Competition",
    "competitionDescription": "Lock or unlock predictions for the competition.",
    "manageCompetition": "Manage Competition",
    "goalsTitle": "Goals",
    "goalsDescription": "Record goal scorers for completed matches. Used for Golden Boot scoring.",
    "manageGoals": "Manage Goals",
    "tournamentResults": "Tournament Results",
    "tournamentResultsDescription": "Set the Champion, Golden Boot, and Golden Ball winners.",
    "setResults": "Set Results",
    "enterMatchResults": "Enter Match Results",
    "enterMatchResultsSubtitle": "Select a match and enter the final score. Scoring will auto-trigger.",
    "matchResult": "Match Result",
    "chooseMatchDescription": "Choose a match from the dropdown and enter the score.",
    "selectMatch": "Select Match",
    "chooseMatch": "Choose a match...",
    "needsResult": "Needs Result",
    "completed": "✓ Completed",
    "teamsNotAssigned": "[Teams not assigned]",
    "score": "{team} Score",
    "penaltyScore": "Penalty Score (optional)",
    "saveResult": "Save Result",
    "resultSaved": "Match result saved and scores updated.",
    "manageLeaguesTitle": "Manage Leagues",
    "manageLeaguesSubtitle": "Create new leagues for users to join.",
    "createLeague": "Create League",
    "createLeagueDescription": "Create a new league with a name and password.",
    "leagueName": "League Name",
    "leagueNamePlaceholder": "e.g. Office Pool 2026",
    "yourDisplayName": "Your Display Name",
    "displayNamePlaceholder": "How others will see you in this league",
    "leaguePassword": "League Password",
    "leaguePasswordPlaceholder": "Password members will use to join",
    "creating": "Creating…",
    "createLeagueButton": "Create League",
    "leagueCreated": "League created successfully!",
    "existingLeagues": "Existing Leagues",
    "leaguesCreated": "{count} leagues created",
    "noLeaguesYet": "No leagues yet.",
    "deleteLeague": "Delete league",
    "deleteLeagueTitle": "Delete league?",
    "deleteLeagueDescription": "Are you sure you want to delete {league}? This will remove all memberships and predictions for this league. This action cannot be undone.",
    "deleting": "Deleting…",
    "deleteLeagueButton": "Delete League",
    "leagueDeleted": "League \"{league}\" deleted.",
    "competitionSettings": "Competition Settings",
    "competitionSettingsSubtitle": "Manage prediction lock status and rescoring.",
    "predictionControls": "Prediction Controls",
    "predictionControlsDescription": "Lock predictions before the tournament starts, or unlock to allow changes.",
    "locked": "Locked",
    "open": "Open",
    "unlockPredictions": "Unlock Predictions",
    "lockPredictions": "Lock Predictions",
    "fullRescore": "Full Rescore",
    "predictionsLocked": "Predictions locked.",
    "predictionsUnlocked": "Predictions unlocked.",
    "rescoreComplete": "Rescore complete: {match} match, {group} group, {advancement} advancement, {totals} totals updated.",
    "noCompetition": "No competition found.",
    "goalsPageTitle": "Goals",
    "goalsPageSubtitle": "Record goal scorers for completed matches. Used for Golden Boot scoring.",
    "match": "Match",
    "selectCompletedMatch": "Select a completed match…",
    "addGoal": "Add Goal",
    "player": "Player",
    "selectPlayer": "Select player…",
    "minute": "Minute",
    "minutePlaceholder": "e.g. 45",
    "type": "Type",
    "addGoalButton": "Add Goal",
    "goalAdded": "Goal added.",
    "goalRemoved": "Goal removed.",
    "goalsCount": "Goals ({count})",
    "noGoalsRecorded": "No goals recorded for this match.",
    "fillAllFields": "Please fill all fields.",
    "minuteRange": "Minute must be between 1 and 150.",
    "tournamentResultsTitle": "Tournament Results",
    "tournamentResultsSubtitle": "Set the Champion, Golden Boot, and Golden Ball winners. Scoring will auto-trigger.",
    "championTitle": "Champion",
    "championDescription": "Select the team that won the tournament.",
    "goldenBootTitle": "Golden Boot",
    "goldenBootDescription": "Select the player who scored the most goals.",
    "goldenBallTitle": "Golden Ball",
    "goldenBallDescription": "Select the best player of the tournament.",
    "selectTeam": "Select Team",
    "chooseTeam": "Choose a team...",
    "choosePlayer": "Choose a player...",
    "setResult": "Set Result",
    "resultUpdated": "{title} updated successfully."
  },
  "errors": {
    "somethingWentWrong": "Something went wrong",
    "unexpectedError": "An unexpected error occurred. Please try again.",
    "wizardError": "Prediction wizard error",
    "wizardErrorDescription": "Something went wrong loading the prediction wizard. Your saved progress is preserved in your browser.",
    "notFound": "The page you're looking for doesn't exist.",
    "goToDashboard": "Go to Dashboard",
    "INVALID_CREDENTIALS": "Invalid credentials.",
    "INVALID_EMAIL_OR_PASSWORD": "Invalid email or password.",
    "EMAIL_ALREADY_EXISTS": "An account with this email already exists.",
    "EMAIL_LINKED_TO_GOOGLE": "This email is linked to Google. Use Google sign in.",
    "SIGNUP_OK_SIGNIN_FAILED": "Account created but sign-in failed. Please try logging in.",
    "INVALID_INPUT": "Invalid input.",
    "LEAGUE_NAME_EXISTS": "A league with this name already exists.",
    "INVALID_LEAGUE_OR_PASSWORD": "Invalid league or password.",
    "ALREADY_MEMBER": "You are already a member of this league.",
    "DISPLAY_NAME_TAKEN": "This display name is already taken in this league.",
    "NOT_A_MEMBER": "You are not a member of this league.",
    "ADMIN_CANNOT_LEAVE": "League administrators cannot leave their own league.",
    "MATCH_NOT_FOUND": "Match not found.",
    "TEAMS_NOT_ASSIGNED": "Both teams must be assigned before entering a result for a knockout match.",
    "COMPETITION_NOT_FOUND": "Competition not found.",
    "LEAGUE_NOT_FOUND": "League not found.",
    "PLAYER_NOT_FOUND": "Player not found.",
    "GOAL_NOT_FOUND": "Goal not found.",
    "CANNOT_ASSIGN_GROUP_TEAMS": "Cannot assign teams to group stage matches.",
    "TEAM_REQUIRED": "At least one team must be provided.",
    "CHAMPION_REQUIRES_TEAM": "Champion requires a team selection.",
    "REQUIRES_PLAYER": "This award requires a player selection.",
    "PREDICTIONS_LOCKED": "Predictions are locked for this competition.",
    "NOT_PREDICTION_OWNER": "You do not own this prediction.",
    "PREDICTION_NOT_FOUND": "Prediction not found.",
    "PREDICTIONS_NOT_LOCKED_YET": "Predictions are not yet locked. You cannot view others' predictions.",
    "PREDICTION_WRONG_LEAGUE": "Prediction does not belong to this league.",
    "MUST_BE_MEMBER": "You must be a member of this league to view predictions.",
    "FORBIDDEN": "You do not have permission to perform this action.",
    "UNAUTHORIZED": "You must be signed in.",
    "UNKNOWN_ERROR": "Something went wrong."
  },
  "stages": {
    "GROUP": "Group Stage",
    "ROUND_OF_32": "Round of 32",
    "ROUND_OF_16": "Round of 16",
    "QUARTER_FINAL": "Quarter-Finals",
    "SEMI_FINAL": "Semi-Finals",
    "THIRD_PLACE": "3rd Place",
    "FINAL": "Final"
  },
  "tournaments": {
    "CHAMPION": "Champion",
    "GOLDEN_BOOT": "Golden Boot",
    "GOLDEN_BALL": "Golden Ball"
  },
  "goals": {
    "NORMAL": "Goal",
    "OWN_GOAL": "Own Goal",
    "PENALTY": "Penalty",
    "PENALTY_SHOOTOUT": "Pen (Shootout)"
  }
}
```

---

## 4. Server Action Error Code Refactoring

### Pattern

**Before** (returns human-readable messages):
```ts
return { error: "A league with this name already exists." };
```

**After** (returns error code):
```ts
return { error: "LEAGUE_NAME_EXISTS" };
```

**Client-side** (translates the code):
```tsx
const t = useTranslations('errors');

useEffect(() => {
  if (state.error) {
    toast.error(t(state.error));
  }
}, [state.error, t]);
```

### Complete Error Code Mapping

#### `src/app/login/actions.ts`
| Current Message | Error Code |
|---|---|
| `"Invalid credentials."` | `INVALID_CREDENTIALS` |
| `"Invalid email or password."` | `INVALID_EMAIL_OR_PASSWORD` |

#### `src/app/signup/actions.ts`
| Current Message | Error Code |
|---|---|
| `"An account with this email already exists."` | `EMAIL_ALREADY_EXISTS` |
| `"This email is linked to Google. Use Google sign in."` | `EMAIL_LINKED_TO_GOOGLE` |
| `"Account created but sign-in failed. Please try logging in."` | `SIGNUP_OK_SIGNIN_FAILED` |
| Zod validation errors | `INVALID_INPUT` |

#### `src/app/poll/actions.ts` (`getLeagueDetailAction`)
| Current Message | Error Code |
|---|---|
| `"You are not a member of this league."` | `NOT_A_MEMBER` |
| `"League not found."` | `LEAGUE_NOT_FOUND` |

#### `src/app/poll/leagues/actions.ts`
| Current Message | Error Code |
|---|---|
| `"A league with this name already exists."` | `LEAGUE_NAME_EXISTS` |
| `"Invalid league or password."` | `INVALID_LEAGUE_OR_PASSWORD` |
| `"You are already a member of this league."` | `ALREADY_MEMBER` |
| `"This display name is already taken in this league."` | `DISPLAY_NAME_TAKEN` |
| `"You are not a member of this league."` | `NOT_A_MEMBER` |
| `"League administrators cannot leave their own league."` | `ADMIN_CANNOT_LEAVE` |

#### `src/app/poll/admin/actions.ts`
| Current Message | Error Code |
|---|---|
| `"Match not found."` | `MATCH_NOT_FOUND` |
| `"Both teams must be assigned..."` | `TEAMS_NOT_ASSIGNED` |
| `"Competition not found."` | `COMPETITION_NOT_FOUND` |
| `"Cannot assign teams to group stage matches."` | `CANNOT_ASSIGN_GROUP_TEAMS` |
| `"At least one team must be provided."` | `TEAM_REQUIRED` |
| `"CHAMPION requires a teamId."` | `CHAMPION_REQUIRES_TEAM` |
| `"... requires a playerId."` | `REQUIRES_PLAYER` |
| `"League not found."` | `LEAGUE_NOT_FOUND` |
| `"Player not found."` | `PLAYER_NOT_FOUND` |
| `"Goal not found."` | `GOAL_NOT_FOUND` |

#### `src/app/poll/predictions/actions.ts`
| Current Message | Error Code |
|---|---|
| `"Predictions are locked for this competition."` | `PREDICTIONS_LOCKED` |
| `"You do not own this prediction."` | `NOT_PREDICTION_OWNER` |
| `"CupPrediction not found."` | `PREDICTION_NOT_FOUND` |
| `"Prediction not found."` | `PREDICTION_NOT_FOUND` |
| `"Predictions are not yet locked..."` | `PREDICTIONS_NOT_LOCKED_YET` |
| `"Prediction does not belong to this league."` | `PREDICTION_WRONG_LEAGUE` |
| `"You must be a member..."` | `MUST_BE_MEMBER` |
| `"You are not a member of this league."` | `NOT_A_MEMBER` |

#### `src/lib/action-utils.ts` (`handleActionError`)
| Current Message | Error Code |
|---|---|
| `"You do not have permission to perform this action."` | `FORBIDDEN` |
| `"You must be signed in."` | `UNAUTHORIZED` |
| `"Something went wrong."` | `UNKNOWN_ERROR` |

#### `src/lib/action-utils.ts` (`assertNotLocked`)
| Current Message | Error Code |
|---|---|
| `"Competition not found."` | `COMPETITION_NOT_FOUND` |
| `"Predictions are locked for this competition."` | `PREDICTIONS_LOCKED` |

---

## 5. Files to Modify — Complete Inventory

### Root/Config Files (4)
1. `next.config.ts` — add next-intl plugin
2. `src/middleware.ts` — locale detection
3. `src/lib/constants.ts` — remove STAGE_LABELS, TOURNAMENT_PREDICTION_LABELS (use translations)
4. `src/lib/action-utils.ts` — return error codes

### New Files (7)
1. `src/i18n/routing.ts`
2. `src/i18n/request.ts`
3. `src/i18n/navigation.ts`
4. `messages/en.json`
5. `messages/es.json`
6. `messages/eu.json`
7. `src/components/locale-switcher.tsx`

### Pages to move & update (20)
1. `src/app/layout.tsx` → `src/app/[locale]/layout.tsx`
2. `src/app/page.tsx` → `src/app/[locale]/page.tsx`
3. `src/app/not-found.tsx` → `src/app/[locale]/not-found.tsx`
4. `src/app/login/page.tsx` → `src/app/[locale]/login/page.tsx`
5. `src/app/signup/page.tsx` → `src/app/[locale]/signup/page.tsx`
6. `src/app/poll/page.tsx` → `src/app/[locale]/poll/page.tsx`
7. `src/app/poll/error.tsx` → `src/app/[locale]/poll/error.tsx`
8. `src/app/poll/layout.tsx` → `src/app/[locale]/poll/layout.tsx`
9. `src/app/poll/loading.tsx` → `src/app/[locale]/poll/loading.tsx`
10. `src/app/poll/admin/page.tsx` → `src/app/[locale]/poll/admin/page.tsx`
11. `src/app/poll/admin/layout.tsx` → `src/app/[locale]/poll/admin/layout.tsx`
12. `src/app/poll/admin/competition/page.tsx`
13. `src/app/poll/admin/goals/page.tsx`
14. `src/app/poll/admin/leagues/page.tsx`
15. `src/app/poll/admin/results/page.tsx`
16. `src/app/poll/admin/tournament/page.tsx`
17. `src/app/poll/leaderboard/page.tsx`
18. `src/app/poll/leagues/page.tsx`
19. `src/app/poll/leagues/[leagueId]/page.tsx`
20. `src/app/poll/leagues/[leagueId]/predict/page.tsx`
21. `src/app/poll/leagues/[leagueId]/predict/error.tsx`
22. `src/app/poll/leagues/[leagueId]/predictions/[cupPredictionId]/page.tsx`
23. `src/app/poll/matches/page.tsx`

### Server Actions to update (8)
1. `src/app/login/actions.ts`
2. `src/app/signup/actions.ts`
3. `src/app/poll/actions.ts`
4. `src/app/poll/auth-actions.ts`
5. `src/app/poll/leagues/actions.ts`
6. `src/app/poll/admin/actions.ts`
7. `src/app/poll/predictions/actions.ts`
8. `src/lib/action-utils.ts`

### Components to update (15)
1. `src/components/poll-header.tsx` — add locale switcher, "Sign out" text
2. `src/components/poll-nav.tsx` — nav labels from translations
3. `src/components/join-league-form.tsx` — form labels, success/error messages
4. `src/components/leave-league-button.tsx` — dialog text
5. `src/components/auth/login-form.tsx` — form labels, error messages, toasts
6. `src/components/auth/signup-form.tsx` — form labels, error messages, toasts
7. `src/components/admin/competition-controls.tsx` — button text, toasts
8. `src/components/admin/create-league-form.tsx` — form labels, toast
9. `src/components/admin/enter-result-form.tsx` — form labels, dropdown text
10. `src/components/admin/enter-goals-form.tsx` — form labels, goal types, toasts
11. `src/components/admin/set-tournament-result-form.tsx` — section titles, toasts
12. `src/components/admin/league-admin-card.tsx` — delete dialog, toast
13. `src/components/prediction-wizard/prediction-wizard.tsx` — step labels, info text
14. `src/components/prediction-wizard/group-step.tsx` — standings header, legend
15. `src/components/prediction-wizard/knockout-step.tsx` — warnings, penalty text
16. `src/components/prediction-wizard/tournament-step.tsx` — labels
17. `src/components/prediction-wizard/review-step.tsx` — summary text, button states
18. `src/components/prediction-wizard/player-combobox.tsx` — placeholder text
19. `src/components/prediction-wizard/types.ts` — `getStepLabel()` function

---

## 6. Key Implementation Notes

### Root Layout (`src/app/[locale]/layout.tsx`)

```tsx
import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const messages = await getMessages();

  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider messages={messages}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
```

### Constants Refactoring

`STAGE_LABELS` and `TOURNAMENT_PREDICTION_LABELS` in `constants.ts` become keys used with `useTranslations('stages')` and `useTranslations('tournaments')`.

The constants file keeps `GROUPS` and `KNOCKOUT_STAGES` (these are data, not display strings), but removes the label maps.

Usage changes from:
```tsx
STAGE_LABELS[stage]
```
to:
```tsx
const t = useTranslations('stages');
t(stage)  // e.g., t('ROUND_OF_32') → "Round of 32"
```

### Locale-Aware Navigation

Replace all imports of:
- `import Link from "next/link"` → `import { Link } from "@/i18n/navigation"`
- `import { redirect } from "next/navigation"` → `import { redirect } from "@/i18n/navigation"`
- `import { useRouter } from "next/navigation"` → `import { useRouter } from "@/i18n/navigation"`
- `import { usePathname } from "next/navigation"` → `import { usePathname } from "@/i18n/navigation"`

### Auth Actions Redirect Path

In `signOutAction`, the `redirectTo` path stays `/login` — `next-intl` middleware will handle adding the locale prefix.

Similarly, in `loginAction` and `signupAction`, `redirectTo: "/poll"` stays as-is.

### Locale Switcher Component

```tsx
"use client";

import { useLocale } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";

const localeConfig = [
  { code: "es", label: "Español", flag: "🇪🇸" },
  { code: "en", label: "English", flag: "🇬🇧" },
  { code: "eu", label: "Euskara", flag: "🏴󠁥󠁳󠁰󠁶󠁿" },
] as const;

export function LocaleSwitcher() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  function handleChange(newLocale: string) {
    router.replace(pathname, { locale: newLocale });
  }

  // dropdown with locale options...
}
```

---

## 7. Implementation Order

1. Install `next-intl`
2. Create `src/i18n/` config files
3. Update `next.config.ts`
4. Update `src/middleware.ts`
5. Move all route files under `src/app/[locale]/`
6. Create `messages/en.json` (complete)
7. Create `messages/es.json` (translated)
8. Create `messages/eu.json` (translated)
9. Refactor server actions to return error codes
10. Update root layout
11. Update public pages (home, login, signup, not-found)
12. Update poll layout, nav, header
13. Create locale switcher
14. Update dashboard page
15. Update leagues pages
16. Update leaderboard page
17. Update matches page
18. Update prediction wizard
19. Update admin pages
20. Update view prediction page
21. Update error pages
22. Update constants.ts
23. Test

---

*Last updated: 2026-04-13*

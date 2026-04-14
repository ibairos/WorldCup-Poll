# 🛠 Phase 9 — User Flow Audit: Issues & Implementation Plan

## Project Context

After a comprehensive recursive trace of every user flow in the app post-Phases 1–8 (including i18n migration), this document captures all remaining issues found. Each issue was verified against the actual codebase to eliminate false positives.

**False positives identified during analysis** (NOT issues):
- ~~Missing i18n keys in ReviewStep~~ — All keys (`advancementPicksNeeded`, `runnerUpLabel`, `thirdPlaceLabel`, etc.) exist in all 3 message files ✅
- ~~Admin enter-result form lacks advancing team UI~~ — The form has penalty score inputs AND advancing team toggle for knockout draws ✅
- ~~Timezone handling in getTodayMatchesAction~~ — Uses explicit Madrid timezone calculation via `getMadridDayBounds()` ✅

---

## Issue Classification

| # | Title | Severity | Category |
|---|-------|----------|----------|
| 1 | Cross-contaminated translations in es.json/eu.json | 🔴 Critical | i18n |
| 2 | Middleware matcher too narrow — bare paths not caught | 🟠 Important | Routing |
| 3 | Non-i18n redirects cause double redirects (8 locations) | 🟠 Important | Routing/Performance |
| 4 | auth.config.ts pages.signIn not locale-documented | 🟠 Important | Code Quality |
| 5 | resolveKnockoutTeam has no recursion depth guard | 🟡 Moderate | Safety |
| 6 | OAuth allowDangerousEmailAccountLinking security risk | 🟡 Moderate | Security |
| 7 | Display name taken error message not specific enough | 🟡 Moderate | UX |
| 8 | "Group X" labels not i18n'd in prediction viewer | 🟢 Minor | i18n |
| 9 | Prediction viewer error handling — blanket notFound() | 🟢 Minor | UX |
| 10 | R32 third-place backtracking failure — no actionable UX feedback | 🟠 Important | UX |

---

## 🔴 Issue 1: Cross-contaminated translations

### Root Cause

During the i18n migration, the `MUST_BE_MEMBER` error key was placed in the wrong language files:
- `messages/es.json` (Spanish) contains the Basque string: `"Liga honetako kidea izan behar duzu aurreikuspenak ikusteko."`
- `messages/eu.json` (Basque) contains the English string: `"You must be a member of this league to view predictions."`

### Fix

- `messages/es.json`: Replace with `"Debes ser miembro de esta liga para ver las predicciones."`
- `messages/eu.json`: Replace with `"Liga honetako kidea izan behar duzu aurreikuspenak ikusteko."`

Also audit all three message files for any other cross-contamination.

### Files to modify
- `messages/es.json`
- `messages/eu.json`

### Complexity: Trivial

---

## 🟠 Issue 2: Middleware matcher too narrow

### Root Cause

The middleware matcher is:
```ts
matcher: ["/", "/(es|en|eu)/:path*"]
```

This only matches `/` and locale-prefixed paths. Bare paths like `/login`, `/poll`, `/signup` (without locale prefix) are NOT caught by the middleware. When NextAuth redirects to `/login` (from `pages.signIn` config), or when other internal redirects use bare paths, the middleware doesn't run to add the locale prefix.

### Fix

Change to the `next-intl` recommended catch-all pattern:
```ts
matcher: ["/((?!api|_next|.*\\..*).*)" ]
```

This catches everything except `/api/*`, `/_next/*`, and static files (anything with a dot in the path). This ensures all paths get locale routing.

### Files to modify
- `src/middleware.ts`

### Complexity: Low

---

## 🟠 Issue 3: Non-i18n redirects cause double redirects

### Root Cause

Multiple files use `redirect("/poll")` or `redirect("/login")` from `next/navigation` instead of the i18n-aware `redirect` from `@/i18n/navigation`. The flow becomes:
1. `redirect("/poll")` → browser goes to `/poll`
2. Middleware sees no locale prefix → redirects to `/es/poll`
3. Page renders

That's 2 redirects instead of 1. With thousands of users, this wastes bandwidth.

### Fix

**Part A — Page-level redirects (5 files)**: Swap the `redirect` import to `@/i18n/navigation`:
- `src/app/[locale]/page.tsx`
- `src/app/[locale]/login/page.tsx`
- `src/app/[locale]/signup/page.tsx`
- `src/app/[locale]/poll/layout.tsx`
- `src/app/[locale]/poll/leagues/[leagueId]/predict/page.tsx`

**Part B — Server action redirects (3 files)**: Use `getLocale()` from `next-intl/server` to construct locale-prefixed `redirectTo` paths:
- `src/app/[locale]/login/actions.ts` — `redirectTo: "/${locale}/poll"`
- `src/app/[locale]/signup/actions.ts` — `redirectTo: "/${locale}/poll"`
- `src/app/[locale]/poll/auth-actions.ts` — `redirectTo: "/${locale}/login"`

For default locale (`es`), the prefix is omitted to match `next-intl` routing config.

### Files to modify
- 5 page files + 3 action files

### Complexity: Low-Medium

---

## 🟠 Issue 4: auth.config.ts pages.signIn not documented

### Root Cause

`pages.signIn: "/login"` in `auth.config.ts` doesn't have a locale prefix. This is correct behavior (middleware handles it) but should be documented for future maintainers.

### Fix

Add explanatory comment to `src/auth.config.ts`.

### Files to modify
- `src/auth.config.ts`

### Complexity: Trivial

---

## 🟡 Issue 5: resolveKnockoutTeam has no recursion depth guard

### Root Cause

The function in `use-wizard-state.ts` recursively resolves teams through `Winner Match N` chains. With real tournament data, max depth is ~5. But with corrupted localStorage or unexpected match data, infinite recursion could cause a stack overflow.

### Fix

Add a `depth` parameter (default 0) with a max guard of 10. Pass `depth + 1` to all recursive calls.

### Files to modify
- `src/components/prediction-wizard/use-wizard-state.ts`

### Complexity: Trivial

---

## 🟡 Issue 6: OAuth allowDangerousEmailAccountLinking security risk

### Root Cause

`allowDangerousEmailAccountLinking: true` in the Google provider config means a verified Google account can auto-link to an existing credential-based user with the same email. An attacker controlling a Google account with a victim's email could hijack their account.

### Fix

In the `signIn` callback in `src/auth.ts`, when a Google user tries to sign in and a credential-based account exists (with password) that isn't already linked to Google, reject the sign-in. Redirect to `/login?error=oauth_not_linked`.

### Files to modify
- `src/auth.ts`

### Complexity: Low

---

## 🟡 Issue 7: Display name taken error not specific enough

### Root Cause

When a user joins a league with a display name that's already taken, the toast shows a generic translated error. The message doesn't tell the user which name was taken or suggest trying another.

### Fix

Update the `DISPLAY_NAME_TAKEN` error messages in all three language files to be more descriptive. The error code system doesn't easily support parameterized messages, so we improve the static message text.

### Files to modify
- `messages/en.json`, `messages/es.json`, `messages/eu.json`

### Complexity: Trivial

---

## 🟢 Issue 8: "Group X" labels not i18n'd in prediction viewer

### Root Cause

In `[cupPredictionId]/page.tsx`, group headers are hardcoded as `Group {gp.group}` and `Group {group}` instead of using the `matches.group` i18n key.

### Fix

Import `getTranslations("matches")` and use `tMatches("group", { letter: group })`.

### Files to modify
- `src/app/[locale]/poll/leagues/[leagueId]/predictions/[cupPredictionId]/page.tsx`

### Complexity: Trivial

---

## 🟢 Issue 9: Prediction viewer blanket notFound()

### Root Cause

When `viewCupPredictionAction` returns an error (e.g., `PREDICTIONS_NOT_LOCKED_YET` or `MUST_BE_MEMBER`), the page calls `notFound()`, showing a 404. This is confusing — the resource exists, the user just can't access it yet.

### Fix

Handle specific error codes before falling through to `notFound()`. Show a meaningful message with a link back to the league page.

### Files to modify
- `src/app/[locale]/poll/leagues/[leagueId]/predictions/[cupPredictionId]/page.tsx`
- `messages/en.json`, `messages/es.json`, `messages/eu.json` (new keys)

### Complexity: Low

---

## 🟠 Issue 10: R32 third-place UX feedback

### Root Cause

When the `assignThirdPlaceToSlots` backtracking algorithm can't assign all 8 third-place teams to their bracket positions, the user sees "TBD" with a generic "teams not determined" message. They have no idea what to fix.

### Fix

In `knockout-step.tsx`, detect when an unresolved match involves a third-place slot (placeholder contains "3rd") and show a specific message suggesting the user adjust group stage scores.

### Files to modify
- `src/components/prediction-wizard/knockout-step.tsx`
- `messages/en.json`, `messages/es.json`, `messages/eu.json` (new key)

### Complexity: Low

---

## Implementation Order

| # | Fix | Effort |
|---|-----|--------|
| 1 | Cross-contaminated translations + full audit | 15 min |
| 2 | Middleware catch-all matcher | 5 min |
| 3 | i18n-aware redirects (pages + actions) | 20 min |
| 4 | auth.config.ts comment | 2 min |
| 5 | Recursion depth guard | 10 min |
| 6 | OAuth security hardening | 15 min |
| 7 | Display name error improvement | 5 min |
| 8 | "Group X" i18n in prediction viewer | 5 min |
| 9 | Prediction viewer error handling | 15 min |
| 10 | R32 third-place UX feedback | 15 min |

**Total: ~2 hours**

Build verification: `tsc --noEmit` per fix, full `npm run build` at end.

---

## Decisions Made

- **Middleware**: Use `next-intl` recommended catch-all pattern
- **OAuth**: Reject Google sign-in for existing credential users (no set-password flow for now)
- **Display name**: Server-side check on submit with clearer error message (no debounced real-time check)
- **Build check**: `tsc --noEmit` per fix, full build at end

---

*Last updated: 2026-04-14*

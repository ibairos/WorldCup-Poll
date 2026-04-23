# ⚽ Porra Mundial 2026

A full-stack prediction game for the 2026 World Cup. Users predict match scores, group standings, knockout advancement, and tournament awards (Champion, Golden Boot, Golden Ball) across all 104 matches.

## Features

- **Prediction Wizard** — 18-step guided wizard covering group stage scores, knockout scores, and tournament awards (Champion, Golden Boot, Golden Ball)
- **Leagues** — Create or join private leagues with passwords; compete against friends on a league leaderboard
- **Live Scoring** — Automated scoring engine evaluates match predictions (exact score, correct result, correct goal difference), group position predictions, advancement predictions, and tournament awards
- **Admin Panel** — Enter match results, lock/unlock predictions, assign knockout teams, set tournament award winners, trigger full rescore
- **Auth** — Email/password and Google OAuth via NextAuth.js v5
- **Dark Mode** — Full dark mode support via shadcn/ui theme tokens

## Tech Stack

- **Framework**: [Next.js 15](https://nextjs.org/) (App Router, Server Actions, React Server Components)
- **Language**: TypeScript
- **Database**: PostgreSQL via [Prisma ORM](https://www.prisma.io/)
- **Auth**: [NextAuth.js v5](https://authjs.dev/)
- **UI**: [shadcn/ui](https://ui.shadcn.com/) + [Tailwind CSS v4](https://tailwindcss.com/)
- **Validation**: [Zod](https://zod.dev/)
- **Toasts**: [Sonner](https://sonner.emilkowal.dev/)

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL database (local or hosted, e.g. Supabase)

### Setup

1. **Clone and install dependencies**
   ```bash
   git clone <repo-url>
   cd WorldCup-Poll
   npm install
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` with your database URL, NextAuth secret, and optionally Google OAuth credentials.

3. **Set up the database**
   ```bash
   npx prisma migrate dev
   npx prisma db seed
   ```
   The seed script creates the 2026 World Cup competition with 48 teams, 104 matches, ~1,200 players, and scoring rules.

4. **Run the development server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Project Structure

```
src/
├── app/                     # Next.js App Router pages & server actions
│   ├── login/               # Login page + action
│   ├── signup/              # Signup page + action
│   └── poll/                # Authenticated app shell
│       ├── actions.ts       # Shared data-fetching actions
│       ├── admin/           # Admin pages (results, leagues, competition)
│       ├── leaderboard/     # Global leaderboard
│       ├── leagues/         # League list, detail, predict, view predictions
│       ├── matches/         # Match schedule & results
│       └── predictions/     # Prediction CRUD actions
├── components/
│   ├── admin/               # Admin-specific components
│   ├── auth/                # Login & signup forms
│   ├── prediction-wizard/   # 7-file wizard sub-component architecture
│   └── ui/                  # shadcn/ui primitives
├── lib/
│   ├── auth-utils.ts        # requireAuth(), requireAdmin() helpers
│   ├── constants.ts         # Groups, knockout stages, stage labels
│   ├── prediction-utils.ts  # Group standings computation, R32 derivation
│   ├── scoring-engine.ts    # Full scoring engine (match, group, advancement, tournament)
│   └── validation/          # Zod schemas for all domains
prisma/
├── schema.prisma            # Full database schema
├── seed.ts                  # Seed script (teams, matches, players, rules)
└── data/
    └── players.ts           # ~1,200 player records
```

## Scoring Rules

| Prediction Type | Points |
|----------------|--------|
| Exact score | 5 |
| Correct goal difference | 3 |
| Correct result (win/draw/loss) | 1 |
| Correct group position (1st–4th) | 2 each |
| Correct R32 advancement | 1 each |
| Correct R16 advancement | 2 each |
| Correct QF advancement | 3 each |
| Correct SF advancement | 5 each |
| Correct finalist | 7 each |
| Champion | 10 |
| Golden Boot | 5 |
| Golden Ball | 5 |

## Environment Variables

See [`.env.example`](.env.example) for the full list:

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string (pooled) |
| `DIRECT_URL` | Yes | PostgreSQL direct connection string |
| `AUTH_SECRET` | Yes | Secret for Auth.js session signing |
| `AUTH_URL` | Yes | Base URL of the app |
| `AUTH_TRUST_HOST` | Yes | Set to `true` behind a reverse proxy |
| `AUTH_GOOGLE_ID` | No | Google OAuth client ID |
| `AUTH_GOOGLE_SECRET` | No | Google OAuth client secret |

## License

Private project — not licensed for redistribution.

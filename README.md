# ⚽ Porra Mundial 2026

A prediction game for the 2026 FIFA World Cup. Before kick-off, each player
fills in the whole tournament: every group-stage and knockout score, the
final group tables, which teams advance each round, and the award winners
(champion, runner-up, third place, Golden Boot, Golden Ball). Points come in
as results land, and players compete on a global leaderboard and in private
leagues.

- **Live:** <https://porramundial.duckdns.org> (the tournament finished in
  July 2026; the site stays up with the final standings).
- **Who uses it:** 150+ players, mostly friends and friends of friends. It
  was never advertised.
- **Languages:** Spanish (default), English, Basque and Catalan.
- **Sister project:** [Porra Zirauki](https://github.com/ibairos/porrazirauki-react),
  a fantasy-cycling league running since 2019.

<!-- Screenshots: add images under .github/screenshots/ and uncomment.
![Prediction wizard, knockout step](.github/screenshots/wizard-knockout.png)
![League leaderboard](.github/screenshots/leaderboard.png)
-->

## Features

- **Prediction wizard:** a 20-step guided flow over all 104 matches. Knockout
  slots fill in from the player's own group picks, including FIFA's
  third-place slot table. Progress is saved in the browser as you go.
- **Leagues:** create or join private leagues with a password or an invite
  link (expiry and max uses), each with its own leaderboard.
- **Scoring engine:** match, group-position, advancement and tournament
  scoring, recomputed when results come in. Rules live in data
  (`prisma/data/scoring-rules.ts`), not code.
- **Results and squads from football-data.org:** a CLI and an admin panel
  sync fixtures, results, goalscorers and squads. Squad changes are
  previewed before they're applied.
- **Admin panel:** enter or correct results, lock predictions, set award
  winners, manage leagues, trigger a full rescore.
- **Auth:** email and password (with reset by email) and Google sign-in via
  Auth.js v5.

## Architecture

```mermaid
flowchart LR
    B[Browser] --> N[Next.js 16 app<br/>Server Components + Server Actions]
    N -->|Prisma| D[(PostgreSQL 16)]
    N -->|Auth.js| G[Google OAuth]
    N -->|SMTP| E[Password-reset email]
    S[Sync CLI / admin panel] -->|football-data.org API| N
    subgraph Raspberry Pi, Docker Compose
        N
        D
    end
```

- **Next.js 16 App Router, React 19, TypeScript.** Pages are Server
  Components and mutations are Server Actions, validated with Zod
  (`src/lib/validation/`). There is no separate API server.
- **Prisma + PostgreSQL.** The schema in `prisma/schema.prisma` covers users,
  leagues, invite links, a `CupPrediction` per player and league, and its
  match, group-position, advancement and tournament predictions.
- **Scoring** in `src/lib/scoring/`, one module per prediction type.
- **Bracket logic** in `src/lib/bracket-*.ts` and
  `src/lib/knockout-hydration.ts`. This resolves the Round of 32 from group
  results and FIFA's third-place table, then fills in later rounds.
- **i18n** with next-intl and locale-prefixed routes (`/en/poll`, `/eu/poll`, …).
- **UI:** shadcn/ui + Tailwind CSS v4, with dark mode.
- **Tests:** Vitest suites for scoring, bracket resolution, knockout
  hydration and wizard storage (`npm test`).
- **Deploy:** `deploy.sh` builds the Docker image and starts it with
  `docker-compose.prod.yml` on a Raspberry Pi. The `scripts/backup*.sh`
  scripts keep hourly, daily and weekly Postgres dumps and sync them to
  another machine.

## Scoring rules

Match predictions earn the outcome points (win, draw or loss), plus the
exact-score points on top if the score is exact.

| Stage | Correct outcome | Exact score (extra) | Max per match |
|-------|-----------------|---------------------|---------------|
| Group stage | 1 | 2 | 3 |
| Round of 32 | 1 | 2 | 3 |
| Round of 16 | 2 | 3 | 5 |
| Quarter-finals | 2 | 4 | 6 |
| Semi-finals | 3 | 4 | 7 |
| Third-place match | 2 | 3 | 5 |
| Final | 3 | 5 | 8 |

| Other predictions | Points |
|-------------------|--------|
| Each team in its correct group position | 1 |
| Each team correctly picked to reach the Round of 32 / 16 / QF / SF / Final | 1 / 2 / 3 / 4 / 5 |
| Champion | 15 |
| Runner-up | 7 |
| Third place | 3 |
| Golden Boot | 5 |
| Golden Ball | 5 |

The source of truth is `prisma/data/scoring-rules.ts`;
`npm run fix:scoring-rules` applies changes to an existing database.

## Getting started

Prerequisites: Node.js 20+ and Docker (for the local Postgres), or any
PostgreSQL 16 database.

```bash
npm install
cp .env.example .env          # local defaults work as-is for the DB
docker compose up -d db       # Postgres on localhost:5432
npx prisma db push            # create the schema
npx prisma db seed            # 48 teams, 104 matches, ~1,200 players, scoring rules
npm run dev                   # http://localhost:3000
```

`docker compose up -d` also starts pgAdmin on <http://localhost:5051>.

| Command | What it does |
|---------|--------------|
| `npm run dev` | Dev server |
| `npm test` | Vitest suites |
| `npm run validate` | ESLint + `tsc --noEmit` |
| `npm run build` | Production build |
| `npm run db:studio` | Prisma Studio |

## Environment variables

See [`.env.example`](.env.example). The main ones:

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL`, `DIRECT_URL` | Yes | PostgreSQL connection strings |
| `AUTH_SECRET` | Yes | Auth.js session signing secret (`openssl rand -base64 32`) |
| `AUTH_URL` | Yes | Base URL of the app |
| `AUTH_TRUST_HOST` | Yes | `true` behind a reverse proxy |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | No | Google sign-in |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | No | Password-reset emails |
| `FOOTBALL_DATA_API_KEY` | No | football-data.org key (fixtures, results, squads) |
| `FOOTBALL_DATA_BASE_URL` | No | Override the football-data.org base URL |
| `NEXT_PUBLIC_SITE_URL` | No | Public URL for canonical links, sitemap and robots.txt |
| `POSTGRES_*`, `PGADMIN_*` | Local only | Credentials for the docker-compose database and pgAdmin |

## Football Data Sync

We integrate with [football-data.org](https://www.football-data.org/) to keep matches, results, and player rosters in sync.

### CLI

```bash
# Match fixtures (one-time bootstrap to create FootballDataMapping rows)
npx tsx scripts/football-sync.ts --mode=bootstrap

# Pull finished match results + goalscorers (run periodically)
npx tsx scripts/football-sync.ts --mode=update

# Pull a single match's result
npx tsx scripts/football-sync.ts --mode=single --match=12345

# Reconcile player squads (admin-triggered preview/apply also available)
npx tsx scripts/football-sync.ts --mode=squads              # all teams
npx tsx scripts/football-sync.ts --mode=squads --team=BR    # one team
npx tsx scripts/football-sync.ts --mode=squads --dry-run    # preview only
```

### Squad sync model

Players are stored in our DB independently of any provider. A separate
`FootballDataPlayerMapping` table links each player to its
football-data.org `id`. Reconciliation buckets each API squad entry as:

- **CREATE** — new in API, not in DB → insert player + mapping
- **UPDATE** — matched by mapping, fields differ → update name/position/number
- **LINK** — matched by fuzzy name only → backfill mapping, update fields
- **DELETE** — mapped DB player no longer in API squad → hard-delete (cascades; user GB/GBL picks become null)
- **UNCHANGED** — mapped, identical → no-op

DB players without a mapping (e.g. manually added) are never auto-deleted.

The seed (`prisma db seed`) now bootstraps players only on a fresh DB; once
players exist, ongoing roster maintenance happens through the admin "Sync
Squads" panel or the CLI above. Routine `./deploy.sh` does not run the seed.

## License

Private project — not licensed for redistribution.

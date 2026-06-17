/**
 * Read-only dump of every prediction a user has made, across all of their
 * league memberships in a competition. Useful when a user reports that the
 * pairings or scores they see in our app diverge from another app and we
 * need the raw stored data to compare.
 *
 * Usage:
 *   USER_EMAIL=foo@bar.com npx tsx scripts/dump-user-predictions.ts
 *   USER_EMAIL=foo@bar.com COMPETITION_NAME="2026 FIFA World Cup" \
 *     npx tsx scripts/dump-user-predictions.ts
 *   USER_EMAIL=foo@bar.com FORMAT=json npx tsx scripts/dump-user-predictions.ts > dump.json
 *
 * In production (Docker):
 *   docker compose -f docker-compose.prod.yml --env-file .env.production exec \
 *     -u root -e USER_EMAIL=foo@bar.com app \
 *     npx tsx scripts/dump-user-predictions.ts
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DEFAULT_COMPETITION_NAME = "2026 FIFA World Cup";

type Format = "text" | "json";

async function main(): Promise<void> {
  const email = process.env.USER_EMAIL?.trim();
  const competitionName = process.env.COMPETITION_NAME ?? DEFAULT_COMPETITION_NAME;
  const format: Format = process.env.FORMAT === "json" ? "json" : "text";

  if (!email) {
    console.error("❌ USER_EMAIL is required.");
    process.exit(1);
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, name: true, createdLeagues: { select: { id: true, name: true } } },
  });

  if (!user) {
    console.error(`❌ No user found with email "${email}".`);
    process.exit(2);
  }

  const competition = await prisma.competition.findUnique({
    where: { name: competitionName },
    select: { id: true, name: true },
  });

  if (!competition) {
    console.error(`❌ Competition "${competitionName}" not found.`);
    process.exit(3);
  }

  const cupPredictions = await prisma.cupPrediction.findMany({
    where: {
      competitionId: competition.id,
      membership: { userId: user.id },
    },
    include: {
      membership: {
        select: {
          id: true,
          displayName: true,
          league: { select: { id: true, name: true } },
        },
      },
      groupPositionPredictions: {
        include: {
          firstPlaceTeam: { select: { code: true, name: true } },
          secondPlaceTeam: { select: { code: true, name: true } },
          thirdPlaceTeam: { select: { code: true, name: true } },
          fourthPlaceTeam: { select: { code: true, name: true } },
        },
        orderBy: { group: "asc" },
      },
      matchPredictions: {
        include: {
          match: {
            select: {
              matchNumber: true,
              stage: true,
              group: true,
              datetime: true,
              placeholderHome: true,
              placeholderAway: true,
              homeTeam: { select: { code: true, name: true } },
              awayTeam: { select: { code: true, name: true } },
              advancingTeam: { select: { code: true, name: true } },
              homeScore: true,
              awayScore: true,
              homeExtraTimeScore: true,
              awayExtraTimeScore: true,
              homePenaltyScore: true,
              awayPenaltyScore: true,
            },
          },
          predictedHomeTeam: { select: { code: true, name: true } },
          predictedAwayTeam: { select: { code: true, name: true } },
          predictedAdvancingTeam: { select: { code: true, name: true } },
        },
        orderBy: { match: { matchNumber: "asc" } },
      },
      advancementPredictions: {
        include: { team: { select: { code: true, name: true } } },
        orderBy: [{ stage: "asc" }, { teamId: "asc" }],
      },
      tournamentPredictions: {
        include: {
          team: { select: { code: true, name: true } },
          player: {
            select: {
              name: true,
              number: true,
              position: true,
              team: { select: { code: true } },
            },
          },
        },
        orderBy: { type: "asc" },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  if (format === "json") {
    console.log(
      JSON.stringify(
        {
          user: { id: user.id, email: user.email, name: user.name },
          competition: { id: competition.id, name: competition.name },
          cupPredictions,
        },
        null,
        2,
      ),
    );
    return;
  }

  // ── Text report ──────────────────────────────────────────
  const line = (s = "") => console.log(s);
  const fmtTeam = (t: { code: string; name: string } | null | undefined) =>
    t ? `${t.code} (${t.name})` : "—";
  const fmtScore = (h: number | null, a: number | null) =>
    h === null || a === null ? "—" : `${h}-${a}`;

  line(`👤 User: ${user.name ?? "(no name)"} <${user.email}>  id=${user.id}`);
  line(`🏆 Competition: ${competition.name}  id=${competition.id}`);
  line(`📋 CupPredictions: ${cupPredictions.length}`);
  line();

  if (cupPredictions.length === 0) {
    line("(no predictions found for this user in this competition)");
    return;
  }

  for (const cp of cupPredictions) {
    line("═".repeat(72));
    line(
      `League: ${cp.membership.league.name}  (membership=${cp.membership.id}, ` +
        `displayName="${cp.membership.displayName}", cupPrediction=${cp.id})`,
    );
    line(`Total points: ${cp.totalPoints}    updated: ${cp.updatedAt.toISOString()}`);
    line();

    // Group positions
    line(`── Group positions (${cp.groupPositionPredictions.length}) ──`);
    for (const g of cp.groupPositionPredictions) {
      line(
        `  Group ${g.group}: 1.${g.firstPlaceTeam.code}  2.${g.secondPlaceTeam.code}  ` +
          `3.${g.thirdPlaceTeam.code}  4.${g.fourthPlaceTeam.code}   pts=${g.pointsEarned}`,
      );
    }
    line();

    // Match predictions, grouped by stage
    const byStage = new Map<string, typeof cp.matchPredictions>();
    for (const mp of cp.matchPredictions) {
      const list = byStage.get(mp.match.stage) ?? [];
      list.push(mp);
      byStage.set(mp.match.stage, list);
    }
    const stageOrder = [
      "GROUP",
      "ROUND_OF_32",
      "ROUND_OF_16",
      "QUARTER_FINAL",
      "SEMI_FINAL",
      "THIRD_PLACE",
      "FINAL",
    ];
    for (const stage of stageOrder) {
      const list = byStage.get(stage);
      if (!list || list.length === 0) continue;
      line(`── ${stage} match predictions (${list.length}) ──`);
      for (const mp of list) {
        const m = mp.match;
        const slot =
          m.homeTeam || m.awayTeam
            ? `${fmtTeam(m.homeTeam)} vs ${fmtTeam(m.awayTeam)}`
            : `${m.placeholderHome ?? "?"} vs ${m.placeholderAway ?? "?"}`;
        const actual = fmtScore(m.homeScore, m.awayScore);
        const predicted = `${mp.predictedHomeScore}-${mp.predictedAwayScore}`;
        const predTeams =
          mp.predictedHomeTeam || mp.predictedAwayTeam
            ? `   predTeams: ${fmtTeam(mp.predictedHomeTeam)} vs ${fmtTeam(mp.predictedAwayTeam)}`
            : "";
        const advancer = mp.predictedAdvancingTeam
          ? `   advancer→${fmtTeam(mp.predictedAdvancingTeam)}`
          : "";
        const actualAdv = m.advancingTeam ? `   actualAdv=${fmtTeam(m.advancingTeam)}` : "";
        line(
          `  M${String(m.matchNumber).padStart(3, " ")} ${m.datetime.toISOString().slice(0, 16)} ` +
            `${slot}   pred=${predicted} actual=${actual}${predTeams}${advancer}${actualAdv}   ` +
            `pts=${mp.pointsEarned}`,
        );
      }
      line();
    }

    // Advancement predictions
    line(`── AdvancementPredictions (${cp.advancementPredictions.length}) ──`);
    const advByStage = new Map<string, typeof cp.advancementPredictions>();
    for (const a of cp.advancementPredictions) {
      const list = advByStage.get(a.stage) ?? [];
      list.push(a);
      advByStage.set(a.stage, list);
    }
    for (const stage of stageOrder) {
      const list = advByStage.get(stage);
      if (!list) continue;
      const teams = list.map((a) => `${a.team.code}(pts=${a.pointsEarned})`).join(", ");
      line(`  ${stage}: ${teams}`);
    }
    line();

    // Tournament predictions
    line(`── TournamentPredictions (${cp.tournamentPredictions.length}) ──`);
    for (const tp of cp.tournamentPredictions) {
      const target = tp.team
        ? fmtTeam(tp.team)
        : tp.player
          ? `${tp.player.name} #${tp.player.number} (${tp.player.position}, ${tp.player.team.code})`
          : "—";
      line(`  ${tp.type}: ${target}   pts=${tp.pointsEarned}`);
    }
    line();
  }

  line("═".repeat(72));
  line("Done.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(99);
  })
  .finally(() => prisma.$disconnect());

import { PrismaClient, MatchStage } from "@prisma/client";
import { PLAYERS } from "./data/players";
import {
  R32_PLACEHOLDERS,
  R16_PAIRINGS,
  QF_PAIRINGS,
  SF_PAIRINGS,
  THIRD_PLACE_PAIRING,
  FINAL_PAIRING,
} from "./data/knockout-layout";

const prisma = new PrismaClient();

// ─── 48 Teams (2026 World Cup Draw — December 5, 2025) ─────────

interface TeamSeed {
  name: string;
  code: string;
  group: string;
}

const TEAMS: TeamSeed[] = [
  // Group A
  { name: "Mexico", code: "MX", group: "A" },
  { name: "South Africa", code: "ZA", group: "A" },
  { name: "South Korea", code: "KR", group: "A" },
  { name: "Czech Republic", code: "CZ", group: "A" },
  // Group B
  { name: "Canada", code: "CA", group: "B" },
  { name: "Bosnia and Herzegovina", code: "BA", group: "B" },
  { name: "Qatar", code: "QA", group: "B" },
  { name: "Switzerland", code: "CH", group: "B" },
  // Group C
  { name: "Brazil", code: "BR", group: "C" },
  { name: "Morocco", code: "MA", group: "C" },
  { name: "Haiti", code: "HT", group: "C" },
  { name: "Scotland", code: "SCO", group: "C" },
  // Group D
  { name: "United States", code: "US", group: "D" },
  { name: "Paraguay", code: "PY", group: "D" },
  { name: "Australia", code: "AU", group: "D" },
  { name: "Turkey", code: "TR", group: "D" },
  // Group E
  { name: "Germany", code: "DE", group: "E" },
  { name: "Curaçao", code: "CW", group: "E" },
  { name: "Ivory Coast", code: "CI", group: "E" },
  { name: "Ecuador", code: "EC", group: "E" },
  // Group F
  { name: "Netherlands", code: "NL", group: "F" },
  { name: "Japan", code: "JP", group: "F" },
  { name: "Sweden", code: "SE", group: "F" },
  { name: "Tunisia", code: "TN", group: "F" },
  // Group G
  { name: "Belgium", code: "BE", group: "G" },
  { name: "Egypt", code: "EG", group: "G" },
  { name: "Iran", code: "IR", group: "G" },
  { name: "New Zealand", code: "NZ", group: "G" },
  // Group H
  { name: "Spain", code: "ES", group: "H" },
  { name: "Cape Verde", code: "CV", group: "H" },
  { name: "Saudi Arabia", code: "SA", group: "H" },
  { name: "Uruguay", code: "UY", group: "H" },
  // Group I
  { name: "France", code: "FR", group: "I" },
  { name: "Senegal", code: "SN", group: "I" },
  { name: "Iraq", code: "IQ", group: "I" },
  { name: "Norway", code: "NO", group: "I" },
  // Group J
  { name: "Argentina", code: "AR", group: "J" },
  { name: "Algeria", code: "DZ", group: "J" },
  { name: "Austria", code: "AT", group: "J" },
  { name: "Jordan", code: "JO", group: "J" },
  // Group K
  { name: "Portugal", code: "PT", group: "K" },
  { name: "DR Congo", code: "CD", group: "K" },
  { name: "Uzbekistan", code: "UZ", group: "K" },
  { name: "Colombia", code: "CO", group: "K" },
  // Group L
  { name: "England", code: "ENG", group: "L" },
  { name: "Croatia", code: "HR", group: "L" },
  { name: "Ghana", code: "GH", group: "L" },
  { name: "Panama", code: "PA", group: "L" },
];

// ─── Group Stage Match Generation ───────────────────────

// Within each group, positions 1-4 correspond to the order of teams above.
// Matchday pairings (standard):
//   MD1: Pos1 vs Pos2, Pos3 vs Pos4
//   MD2: Pos1 vs Pos3, Pos4 vs Pos2
//   MD3: Pos4 vs Pos1, Pos2 vs Pos3
const GROUP_MATCHDAY_PAIRINGS: [number, number][][] = [
  [[0, 1], [2, 3]], // MD1
  [[0, 2], [3, 1]], // MD2
  [[3, 0], [1, 2]], // MD3
];

// Approximate matchday dates per group (times are placeholder UTC)
const GROUP_MD_DATES: Record<string, [string, string, string]> = {
  A: ["2026-06-11T18:00:00Z", "2026-06-18T18:00:00Z", "2026-06-24T20:00:00Z"],
  B: ["2026-06-12T18:00:00Z", "2026-06-18T21:00:00Z", "2026-06-24T20:00:00Z"],
  C: ["2026-06-13T18:00:00Z", "2026-06-19T18:00:00Z", "2026-06-24T20:00:00Z"],
  D: ["2026-06-12T21:00:00Z", "2026-06-19T21:00:00Z", "2026-06-25T20:00:00Z"],
  E: ["2026-06-14T18:00:00Z", "2026-06-20T18:00:00Z", "2026-06-25T20:00:00Z"],
  F: ["2026-06-14T21:00:00Z", "2026-06-20T21:00:00Z", "2026-06-25T20:00:00Z"],
  G: ["2026-06-15T18:00:00Z", "2026-06-21T18:00:00Z", "2026-06-26T20:00:00Z"],
  H: ["2026-06-15T21:00:00Z", "2026-06-21T21:00:00Z", "2026-06-26T20:00:00Z"],
  I: ["2026-06-16T18:00:00Z", "2026-06-22T18:00:00Z", "2026-06-26T20:00:00Z"],
  J: ["2026-06-16T21:00:00Z", "2026-06-22T21:00:00Z", "2026-06-27T20:00:00Z"],
  K: ["2026-06-17T18:00:00Z", "2026-06-23T18:00:00Z", "2026-06-27T20:00:00Z"],
  L: ["2026-06-17T21:00:00Z", "2026-06-23T21:00:00Z", "2026-06-27T20:00:00Z"],
};

const GROUPS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"];

interface MatchSeed {
  matchNumber: number;
  stage: MatchStage;
  group: string | null;
  datetime: string;
  homeTeamCode: string | null;
  awayTeamCode: string | null;
  placeholderHome: string | null;
  placeholderAway: string | null;
}

function buildGroupMatches(): MatchSeed[] {
  const matches: MatchSeed[] = [];
  let matchNumber = 1;

  for (const group of GROUPS) {
    const groupTeams = TEAMS.filter((t) => t.group === group);
    const dates = GROUP_MD_DATES[group];

    for (let md = 0; md < 3; md++) {
      const pairings = GROUP_MATCHDAY_PAIRINGS[md];
      for (let p = 0; p < pairings.length; p++) {
        const [homeIdx, awayIdx] = pairings[p];
        matches.push({
          matchNumber,
          stage: MatchStage.GROUP,
          group,
          datetime: dates[md],
          homeTeamCode: groupTeams[homeIdx].code,
          awayTeamCode: groupTeams[awayIdx].code,
          placeholderHome: null,
          placeholderAway: null,
        });
        matchNumber++;
      }
    }
  }

  return matches;
}

// ─── Knockout Stage Match Placeholders ──────────────────
//
// Knockout placeholders (R32 → Final) are sourced from
// `prisma/data/knockout-layout.ts`, which encodes the FIFA Annex C
// bracket. Both this seed and `scripts/fix-bracket-placeholders.ts`
// read from the same module so seeding fresh DBs and migrating
// existing DBs always agree.
//
// `startNumber` is preserved as a parameter for symmetry with
// `buildGroupMatches`, but the layout module is the source of truth
// for match numbers (73–104) and they are validated below.

function buildKnockoutMatches(startNumber: number): MatchSeed[] {
  const stageByMatchNumber = new Map<number, MatchStage>();
  for (const r of R32_PLACEHOLDERS) stageByMatchNumber.set(r.matchNumber, MatchStage.ROUND_OF_32);
  for (const r of R16_PAIRINGS) stageByMatchNumber.set(r.matchNumber, MatchStage.ROUND_OF_16);
  for (const r of QF_PAIRINGS) stageByMatchNumber.set(r.matchNumber, MatchStage.QUARTER_FINAL);
  for (const r of SF_PAIRINGS) stageByMatchNumber.set(r.matchNumber, MatchStage.SEMI_FINAL);
  stageByMatchNumber.set(THIRD_PLACE_PAIRING.matchNumber, MatchStage.THIRD_PLACE);
  stageByMatchNumber.set(FINAL_PAIRING.matchNumber, MatchStage.FINAL);

  const ordered = [
    ...R32_PLACEHOLDERS,
    ...R16_PAIRINGS,
    ...QF_PAIRINGS,
    ...SF_PAIRINGS,
    THIRD_PLACE_PAIRING,
    FINAL_PAIRING,
  ];

  // Sanity check: the layout module assumes match numbering continues
  // immediately after the group stage. If the group stage is ever resized,
  // the layout module needs updating.
  if (ordered[0].matchNumber !== startNumber) {
    throw new Error(
      `Knockout layout starts at match ${ordered[0].matchNumber} but seed expected ${startNumber}. ` +
        `Update prisma/data/knockout-layout.ts if the group stage was resized.`
    );
  }

  return ordered.map((entry) => ({
    matchNumber: entry.matchNumber,
    stage: stageByMatchNumber.get(entry.matchNumber)!,
    group: null,
    datetime: entry.datetime,
    homeTeamCode: null,
    awayTeamCode: null,
    placeholderHome: entry.placeholderHome,
    placeholderAway: entry.placeholderAway,
  }));
}

// ─── Main Seed Function ─────────────────────────────────

async function main() {
  console.log("🌱 Seeding database...\n");

  // 1. Upsert Competition
  const competition = await prisma.competition.upsert({
    where: { name: "2026 FIFA World Cup" },
    update: {},
    create: {
      name: "2026 FIFA World Cup",
      description:
        "The 23rd World Cup, hosted by Canada, Mexico, and the United States. " +
        "48 teams in 12 groups, 104 matches from June 11 to July 19, 2026.",
      startDate: new Date("2026-06-11T00:00:00Z"),
      endDate: new Date("2026-07-19T23:59:59Z"),
      predictionsLockedAt: null,
    },
  });

  console.log(`✅ Competition: ${competition.name} (${competition.id})`);

  // 2. Upsert Scoring Rules
  // ── Easy to modify: change point values here ──────────
  const scoringRules = [
    // Match predictions — Group stage (max 3 per match)
    { name: "GROUP_CORRECT_OUTCOME", points: 1 },
    { name: "GROUP_EXACT_SCORE", points: 2 },
    // Match predictions — Round of 32 (max 3 per match)
    { name: "ROUND_OF_32_CORRECT_OUTCOME", points: 1 },
    { name: "ROUND_OF_32_EXACT_SCORE", points: 2 },
    // Match predictions — Round of 16 (max 5 per match)
    { name: "ROUND_OF_16_CORRECT_OUTCOME", points: 2 },
    { name: "ROUND_OF_16_EXACT_SCORE", points: 3 },
    // Match predictions — Quarter-finals (max 6 per match)
    { name: "QUARTER_FINAL_CORRECT_OUTCOME", points: 2 },
    { name: "QUARTER_FINAL_EXACT_SCORE", points: 4 },
    // Match predictions — Semi-finals (max 7 per match)
    { name: "SEMI_FINAL_CORRECT_OUTCOME", points: 3 },
    { name: "SEMI_FINAL_EXACT_SCORE", points: 4 },
    // Match predictions — Third-place match (max 5 per match)
    { name: "THIRD_PLACE_CORRECT_OUTCOME", points: 2 },
    { name: "THIRD_PLACE_EXACT_SCORE", points: 3 },
    // Match predictions — Final (max 8 per match)
    { name: "FINAL_CORRECT_OUTCOME", points: 3 },
    { name: "FINAL_EXACT_SCORE", points: 5 },
    // Advancement predictions (per correct team, escalating)
    { name: "ADVANCEMENT_ROUND_OF_32", points: 1 },
    { name: "ADVANCEMENT_ROUND_OF_16", points: 2 },
    { name: "ADVANCEMENT_QUARTER_FINAL", points: 3 },
    { name: "ADVANCEMENT_SEMI_FINAL", points: 4 },
    { name: "ADVANCEMENT_FINAL", points: 5 },
    // Group position predictions (per correct team-position pick)
    { name: "GROUP_POSITION_CORRECT", points: 2 },
    // Tournament predictions
    { name: "CHAMPION", points: 15 },
    { name: "RUNNER_UP", points: 7 },
    { name: "THIRD_PLACE", points: 3 },
    { name: "GOLDEN_BOOT", points: 5 },
    { name: "GOLDEN_BALL", points: 5 },
  ];

  for (const rule of scoringRules) {
    await prisma.scoringRule.upsert({
      where: {
        competitionId_name: {
          competitionId: competition.id,
          name: rule.name,
        },
      },
      update: { points: rule.points },
      create: {
        competitionId: competition.id,
        name: rule.name,
        points: rule.points,
      },
    });
  }

  console.log(`✅ Scoring rules: ${scoringRules.map((r) => `${r.name}=${r.points}`).join(", ")}`);

  // 3. Upsert Teams
  const teamMap = new Map<string, string>(); // code → id

  for (const team of TEAMS) {
    const created = await prisma.team.upsert({
      where: { code: team.code },
      update: { name: team.name, group: team.group },
      create: { name: team.name, code: team.code, group: team.group },
    });
    teamMap.set(team.code, created.id);
  }

  console.log(`✅ Teams: ${TEAMS.length} teams across ${GROUPS.length} groups`);

  // 4. Bootstrap Players (FIRST RUN ONLY)
  // Once any players exist in the DB, ongoing maintenance is done via the
  // admin "Sync Squads" feature (powered by football-data.org). Re-running
  // the seed must NOT clobber squad updates, so we skip the player block
  // entirely when the DB is already populated.
  const existingPlayerCount = await prisma.player.count();

  if (existingPlayerCount > 0) {
    console.log(
      `⏭️  Players already exist (${existingPlayerCount}). ` +
        `Skipping player seed — use admin → Sync Squads to update rosters.`
    );
  } else {
    let playersCreated = 0;

    for (const player of PLAYERS) {
      const teamId = teamMap.get(player.teamCode);
      if (!teamId) {
        console.warn(`⚠️ Unknown team code "${player.teamCode}" for player "${player.name}", skipping.`);
        continue;
      }

      await prisma.player.create({
        data: {
          name: player.name,
          position: player.position,
          number: player.number,
          teamId,
        },
      });
      playersCreated++;
    }

    console.log(`✅ Players: ${playersCreated} created (${PLAYERS.length} attempted)`);
  }

  // 5. Build all 104 matches
  const groupMatches = buildGroupMatches();
  const knockoutMatches = buildKnockoutMatches(groupMatches.length + 1);
  const allMatches = [...groupMatches, ...knockoutMatches];

  console.log(
    `\n📋 Match breakdown:` +
      `\n   Group stage: ${groupMatches.length}` +
      `\n   Round of 32: ${knockoutMatches.filter((m) => m.stage === MatchStage.ROUND_OF_32).length}` +
      `\n   Round of 16: ${knockoutMatches.filter((m) => m.stage === MatchStage.ROUND_OF_16).length}` +
      `\n   Quarter-finals: ${knockoutMatches.filter((m) => m.stage === MatchStage.QUARTER_FINAL).length}` +
      `\n   Semi-finals: ${knockoutMatches.filter((m) => m.stage === MatchStage.SEMI_FINAL).length}` +
      `\n   Third-place: ${knockoutMatches.filter((m) => m.stage === MatchStage.THIRD_PLACE).length}` +
      `\n   Final: ${knockoutMatches.filter((m) => m.stage === MatchStage.FINAL).length}` +
      `\n   Total: ${allMatches.length}`
  );

  // 6. Upsert Matches
  let created = 0;
  let updated = 0;

  for (const match of allMatches) {
    const homeTeamId = match.homeTeamCode ? teamMap.get(match.homeTeamCode) ?? null : null;
    const awayTeamId = match.awayTeamCode ? teamMap.get(match.awayTeamCode) ?? null : null;

    const existing = await prisma.match.findUnique({
      where: {
        competitionId_matchNumber: {
          competitionId: competition.id,
          matchNumber: match.matchNumber,
        },
      },
    });

    if (existing) {
      await prisma.match.update({
        where: { id: existing.id },
        data: {
          stage: match.stage,
          group: match.group,
          datetime: new Date(match.datetime),
          homeTeamId,
          awayTeamId,
          placeholderHome: match.placeholderHome,
          placeholderAway: match.placeholderAway,
        },
      });
      updated++;
    } else {
      await prisma.match.create({
        data: {
          competitionId: competition.id,
          matchNumber: match.matchNumber,
          stage: match.stage,
          group: match.group,
          datetime: new Date(match.datetime),
          homeTeamId,
          awayTeamId,
          placeholderHome: match.placeholderHome,
          placeholderAway: match.placeholderAway,
        },
      });
      created++;
    }
  }

  console.log(`\n✅ Matches: ${created} created, ${updated} updated`);
  console.log("\n🎉 Seed completed successfully!");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

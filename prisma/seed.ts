import { PrismaClient, MatchStage } from "@prisma/client";
import { PLAYERS } from "./data/players";

const prisma = new PrismaClient();

// ─── 48 Teams (2026 FIFA World Cup Draw — December 5, 2025) ─────────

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
// Matchday pairings (FIFA standard):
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

function buildKnockoutMatches(startNumber: number): MatchSeed[] {
  const matches: MatchSeed[] = [];
  let n = startNumber;

  // Round of 32 — 16 matches (Jun 28 – Jul 3)
  // Bracket per FIFA: winners, runners-up, and 8 best 3rd-place teams
  // Placeholder names indicate the source; exact 3rd-place assignments
  // depend on which 8 of 12 third-placed teams qualify.
  const r32: [string, string, string][] = [
    // [placeholderHome, placeholderAway, date]
    ["Winner Group A", "3rd Group C/D/E/F", "2026-06-28T18:00:00Z"],
    ["Winner Group B", "3rd Group A/D/E/F", "2026-06-28T21:00:00Z"],
    ["Winner Group C", "3rd Group A/B/F/G", "2026-06-29T18:00:00Z"],
    ["Winner Group D", "3rd Group B/E/F/G", "2026-06-29T21:00:00Z"],
    ["Winner Group E", "3rd Group A/B/C/D", "2026-06-30T18:00:00Z"],
    ["Winner Group F", "3rd Group D/E/G/H", "2026-06-30T21:00:00Z"],
    ["Winner Group G", "3rd Group H/I/J/K", "2026-07-01T18:00:00Z"],
    ["Winner Group H", "3rd Group I/J/K/L", "2026-07-01T21:00:00Z"],
    ["Winner Group I", "3rd Group H/J/K/L", "2026-07-02T18:00:00Z"],
    ["Winner Group J", "3rd Group G/H/I/L", "2026-07-02T21:00:00Z"],
    ["Winner Group K", "3rd Group G/H/I/J", "2026-07-03T18:00:00Z"],
    ["Winner Group L", "3rd Group G/I/K/L", "2026-07-03T21:00:00Z"],
    ["Runner-up Group A", "Runner-up Group B", "2026-06-28T15:00:00Z"],
    ["Runner-up Group C", "Runner-up Group D", "2026-06-29T15:00:00Z"],
    ["Runner-up Group E", "Runner-up Group F", "2026-06-30T15:00:00Z"],
    ["Runner-up Group G", "Runner-up Group H", "2026-07-01T15:00:00Z"],
  ];

  for (const [home, away, date] of r32) {
    matches.push({
      matchNumber: n++,
      stage: MatchStage.ROUND_OF_32,
      group: null,
      datetime: date,
      homeTeamCode: null,
      awayTeamCode: null,
      placeholderHome: home,
      placeholderAway: away,
    });
  }

  // Round of 16 — 8 matches (Jul 4–7)
  const r16Dates = [
    "2026-07-04T18:00:00Z",
    "2026-07-04T21:00:00Z",
    "2026-07-05T18:00:00Z",
    "2026-07-05T21:00:00Z",
    "2026-07-06T18:00:00Z",
    "2026-07-06T21:00:00Z",
    "2026-07-07T18:00:00Z",
    "2026-07-07T21:00:00Z",
  ];

  for (let i = 0; i < 8; i++) {
    matches.push({
      matchNumber: n++,
      stage: MatchStage.ROUND_OF_16,
      group: null,
      datetime: r16Dates[i],
      homeTeamCode: null,
      awayTeamCode: null,
      placeholderHome: `Winner Match ${startNumber + i * 2}`,
      placeholderAway: `Winner Match ${startNumber + i * 2 + 1}`,
    });
  }

  // Quarter-finals — 4 matches (Jul 9–11)
  const qfDates = [
    "2026-07-09T18:00:00Z",
    "2026-07-09T21:00:00Z",
    "2026-07-10T18:00:00Z",
    "2026-07-10T21:00:00Z",
  ];
  const r16Start = startNumber + 16; // first R16 match number

  for (let i = 0; i < 4; i++) {
    matches.push({
      matchNumber: n++,
      stage: MatchStage.QUARTER_FINAL,
      group: null,
      datetime: qfDates[i],
      homeTeamCode: null,
      awayTeamCode: null,
      placeholderHome: `Winner Match ${r16Start + i * 2}`,
      placeholderAway: `Winner Match ${r16Start + i * 2 + 1}`,
    });
  }

  // Semi-finals — 2 matches (Jul 14–15)
  const qfStart = r16Start + 8; // first QF match number

  matches.push({
    matchNumber: n++,
    stage: MatchStage.SEMI_FINAL,
    group: null,
    datetime: "2026-07-14T21:00:00Z",
    homeTeamCode: null,
    awayTeamCode: null,
    placeholderHome: `Winner Match ${qfStart}`,
    placeholderAway: `Winner Match ${qfStart + 1}`,
  });

  matches.push({
    matchNumber: n++,
    stage: MatchStage.SEMI_FINAL,
    group: null,
    datetime: "2026-07-15T21:00:00Z",
    homeTeamCode: null,
    awayTeamCode: null,
    placeholderHome: `Winner Match ${qfStart + 2}`,
    placeholderAway: `Winner Match ${qfStart + 3}`,
  });

  // Third-place match (Jul 18)
  const sfStart = qfStart + 4; // first SF match number

  matches.push({
    matchNumber: n++,
    stage: MatchStage.THIRD_PLACE,
    group: null,
    datetime: "2026-07-18T21:00:00Z",
    homeTeamCode: null,
    awayTeamCode: null,
    placeholderHome: `Loser Match ${sfStart}`,
    placeholderAway: `Loser Match ${sfStart + 1}`,
  });

  // Final (Jul 19)
  matches.push({
    matchNumber: n++,
    stage: MatchStage.FINAL,
    group: null,
    datetime: "2026-07-19T21:00:00Z",
    homeTeamCode: null,
    awayTeamCode: null,
    placeholderHome: `Winner Match ${sfStart}`,
    placeholderAway: `Winner Match ${sfStart + 1}`,
  });

  return matches;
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
        "The 23rd FIFA World Cup, hosted by Canada, Mexico, and the United States. " +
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
    // Match predictions — Group stage
    { name: "GROUP_CORRECT_OUTCOME", points: 1 },
    { name: "GROUP_CORRECT_GOAL_DIFFERENCE", points: 1 },
    { name: "GROUP_EXACT_SCORE", points: 1 },
    // Match predictions — Round of 32
    { name: "ROUND_OF_32_CORRECT_OUTCOME", points: 1 },
    { name: "ROUND_OF_32_CORRECT_GOAL_DIFFERENCE", points: 2 },
    { name: "ROUND_OF_32_EXACT_SCORE", points: 3 },
    // Match predictions — Round of 16
    { name: "ROUND_OF_16_CORRECT_OUTCOME", points: 1 },
    { name: "ROUND_OF_16_CORRECT_GOAL_DIFFERENCE", points: 2 },
    { name: "ROUND_OF_16_EXACT_SCORE", points: 3 },
    // Match predictions — Quarter-finals
    { name: "QUARTER_FINAL_CORRECT_OUTCOME", points: 1 },
    { name: "QUARTER_FINAL_CORRECT_GOAL_DIFFERENCE", points: 2 },
    { name: "QUARTER_FINAL_EXACT_SCORE", points: 3 },
    // Match predictions — Semi-finals
    { name: "SEMI_FINAL_CORRECT_OUTCOME", points: 1 },
    { name: "SEMI_FINAL_CORRECT_GOAL_DIFFERENCE", points: 2 },
    { name: "SEMI_FINAL_EXACT_SCORE", points: 3 },
    // Match predictions — Third-place match
    { name: "THIRD_PLACE_CORRECT_OUTCOME", points: 1 },
    { name: "THIRD_PLACE_CORRECT_GOAL_DIFFERENCE", points: 2 },
    { name: "THIRD_PLACE_EXACT_SCORE", points: 3 },
    // Match predictions — Final
    { name: "FINAL_CORRECT_OUTCOME", points: 1 },
    { name: "FINAL_CORRECT_GOAL_DIFFERENCE", points: 2 },
    { name: "FINAL_EXACT_SCORE", points: 3 },
    // Group position predictions (per correct pick)
    { name: "GROUP_POSITION_FIRST", points: 1 },
    { name: "GROUP_POSITION_SECOND", points: 1 },
    { name: "GROUP_POSITION_THIRD", points: 1 },
    { name: "GROUP_POSITION_FOURTH", points: 1 },
    // Advancement predictions (per correct team, escalating)
    { name: "ADVANCEMENT_ROUND_OF_32", points: 1 },
    { name: "ADVANCEMENT_ROUND_OF_16", points: 2 },
    { name: "ADVANCEMENT_QUARTER_FINAL", points: 3 },
    { name: "ADVANCEMENT_SEMI_FINAL", points: 4 },
    { name: "ADVANCEMENT_FINAL", points: 5 },
    // Tournament predictions
    { name: "CHAMPION", points: 10 },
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

  // 4. Upsert Players
  let playersCreated = 0;
  let playersUpdated = 0;

  for (const player of PLAYERS) {
    const teamId = teamMap.get(player.teamCode);
    if (!teamId) {
      console.warn(`⚠️ Unknown team code "${player.teamCode}" for player "${player.name}", skipping.`);
      continue;
    }

    const existing = await prisma.player.findFirst({
      where: { teamId, number: player.number },
    });

    if (existing) {
      await prisma.player.update({
        where: { id: existing.id },
        data: { name: player.name, position: player.position },
      });
      playersUpdated++;
    } else {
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
  }

  console.log(`✅ Players: ${playersCreated} created, ${playersUpdated} updated (${PLAYERS.length} total)`);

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

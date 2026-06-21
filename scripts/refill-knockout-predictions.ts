/**
 * One-shot refill of knockout predictions for polls that were NEVER fixed up
 * after the 2026-06 bracket-wiring correction.
 *
 * Background: the remediation (scripts/remediate-bracket-predictions.ts)
 * deleted each poll's R16→Final bracket and its CHAMPION/RUNNER_UP/THIRD_PLACE
 * picks, expecting users to re-enter them via the in-app knockout re-entry
 * window. Some users never did. This script fills those gaps automatically so
 * every poll has a complete, scoreable knockout bracket.
 *
 * Refill policy (agreed with the product owner):
 *   - The ONLY thing recovered from the user's original (pre-bug) poll is their
 *     predicted CHAMPION team — read from a pre-remediation backup via
 *     `scripts/extract-original-champions.sh` → champions.json. (The R32/R16
 *     wiring was wrong before 2026-06-16, so the original match/R32 scores are
 *     meaningless and are NOT reused.)
 *   - That champion ("anchor") is forced to WIN every match on its path
 *     (R32 → Final), so it ends up champion again.
 *   - EVERY other match gets a true-random scoreline (0–3 each side); draws get
 *     a random advancing team. Extra-time scores are never set.
 *   - The anchor's own matches also get random 0–3 scorelines, but the higher
 *     score is assigned to the anchor (and draws resolve to the anchor) so it
 *     always advances.
 *
 * What is persisted (mirrors exactly what the in-app re-entry submit writes):
 *   - MatchPrediction for ALL knockout matches (R32 73–88 … Final 104):
 *     predictedHomeScore/AwayScore, predictedHomeTeamId/AwayTeamId, and
 *     predictedAdvancingTeamId on draws.
 *   - AdvancementPrediction for ROUND_OF_16 / QUARTER_FINAL / SEMI_FINAL /
 *     FINAL (the teams playing each stage). ROUND_OF_32 advancement is
 *     group-derived and is left untouched.
 *   - TournamentPrediction CHAMPION (= anchor), RUNNER_UP, THIRD_PLACE.
 *
 * Never touched: group match predictions, GroupPositionPrediction, ROUND_OF_32
 * advancement, GOLDEN_BOOT / GOLDEN_BALL.
 *
 * The R32 participants for each poll are derived from that poll's own
 * (preserved, trusted) group match predictions using the same pure helpers the
 * app uses, so the bracket matches what the user would see in-app.
 *
 * Idempotency: the target set is "polls with NO R16-onward AdvancementPrediction"
 * — once a poll is refilled it drops out of the set, so re-runs are safe no-ops.
 * Randomness is seeded per-poll (from the cupPrediction id, plus optional SEED),
 * so a DRY_RUN preview produces the SAME bracket the real run will write.
 *
 * Usage:
 *   DRY_RUN=1 npx tsx scripts/refill-knockout-predictions.ts          # preview
 *   npx tsx scripts/refill-knockout-predictions.ts                    # apply
 *   CHAMPIONS_FILE=champions.json npx tsx scripts/refill-knockout-predictions.ts
 *   COMPETITION_NAME="2026 FIFA World Cup" SEED=42 DRY_RUN=1 npx tsx scripts/refill-knockout-predictions.ts
 *
 * In production (Docker):
 *   docker compose -f docker-compose.prod.yml --env-file .env.production exec \
 *     -u root -e CHAMPIONS_FILE=/app/champions.json app \
 *     npx tsx scripts/refill-knockout-predictions.ts
 */

import { readFileSync } from "node:fs";
import { PrismaClient, type MatchStage } from "@prisma/client";

import {
  computeGroupStandingsFromScores,
  buildR32PlaceholderMapping,
  type MatchScore,
} from "../src/lib/prediction-utils";
import { resolveKnockoutTeam, type BracketMatchInput } from "../src/lib/bracket-resolution";

const prisma = new PrismaClient();

const DEFAULT_COMPETITION_NAME = "2026 FIFA World Cup";

const R16_ONWARD_STAGES: MatchStage[] = [
  "ROUND_OF_16",
  "QUARTER_FINAL",
  "SEMI_FINAL",
  "FINAL",
];

/** Stages that produce an AdvancementPrediction in the refill (mirrors the wizard). */
const ADVANCEMENT_STAGE_SET = new Set<string>(R16_ONWARD_STAGES);

interface ChampionsFile {
  competitionName?: string;
  champions: Record<string, string | null>;
}

// ── Seeded RNG (mulberry32) so DRY_RUN matches the real run ───────────────────
function hashStringToUint32(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface SimMatch {
  matchId: string;
  matchNumber: number;
  stage: string;
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  advancerId: string | null;
  winnerId: string;
  loserId: string;
}

/**
 * Simulate a single poll's knockout bracket (R32 → Final) and return the per-
 * match results plus the derived champion/runner-up/third place. Returns null
 * if the bracket can't be fully resolved (e.g. incomplete group predictions).
 */
function simulateBracket(
  knockout: BracketMatchInput[],
  r32PlaceholderMap: Map<string, string>,
  anchorTeamId: string | null,
  rand: () => number,
): {
  matches: SimMatch[];
  championId: string;
  runnerUpId: string;
  thirdPlaceId: string | null;
} | null {
  const ordered = [...knockout].sort((a, b) => a.matchNumber - b.matchNumber);

  const matchScores: Record<string, { homeScore: number; awayScore: number }> = {};
  const advancers: Record<string, string> = {};
  const result: SimMatch[] = [];

  const randScore = () => Math.floor(rand() * 4); // 0..3 inclusive

  for (const m of ordered) {
    const home = resolveKnockoutTeam(m, "home", knockout, matchScores, advancers, r32PlaceholderMap);
    const away = resolveKnockoutTeam(m, "away", knockout, matchScores, advancers, r32PlaceholderMap);
    if (!home || !away) {
      return null;
    }

    let homeScore = randScore();
    let awayScore = randScore();

    // The anchor (champion) never plays the third-place match, but guard anyway.
    const anchorIsHome = anchorTeamId !== null && home === anchorTeamId && m.stage !== "THIRD_PLACE";
    const anchorIsAway = anchorTeamId !== null && away === anchorTeamId && m.stage !== "THIRD_PLACE";

    if (anchorIsHome && homeScore < awayScore) {
      [homeScore, awayScore] = [awayScore, homeScore];
    } else if (anchorIsAway && awayScore < homeScore) {
      [homeScore, awayScore] = [awayScore, homeScore];
    }

    let advancerId: string | null = null;
    let winnerId: string;
    if (homeScore > awayScore) {
      winnerId = home;
    } else if (awayScore > homeScore) {
      winnerId = away;
    } else {
      // Draw → pick an advancer. Anchor always advances; otherwise random.
      if (anchorIsHome) advancerId = home;
      else if (anchorIsAway) advancerId = away;
      else advancerId = rand() < 0.5 ? home : away;
      winnerId = advancerId;
    }
    const loserId = winnerId === home ? away : home;

    matchScores[m.id] = { homeScore, awayScore };
    if (advancerId) advancers[m.id] = advancerId;

    const sim: SimMatch = {
      matchId: m.id,
      matchNumber: m.matchNumber,
      stage: m.stage,
      homeTeamId: home,
      awayTeamId: away,
      homeScore,
      awayScore,
      advancerId,
      winnerId,
      loserId,
    };
    result.push(sim);
  }

  const finalSim = result.find((s) => s.stage === "FINAL");
  if (!finalSim) return null;
  const thirdSim = result.find((s) => s.stage === "THIRD_PLACE") ?? null;

  return {
    matches: result,
    championId: finalSim.winnerId,
    runnerUpId: finalSim.loserId,
    thirdPlaceId: thirdSim ? thirdSim.winnerId : null,
  };
}

async function main(): Promise<void> {
  const competitionName = process.env.COMPETITION_NAME ?? DEFAULT_COMPETITION_NAME;
  const dryRun = process.env.DRY_RUN === "1" || process.env.DRY_RUN === "true";
  const championsFile = process.env.CHAMPIONS_FILE ?? "champions.json";
  const globalSeed = process.env.SEED ? hashStringToUint32(process.env.SEED) : 0;

  console.log(`🔧 refill-knockout-predictions.ts`);
  console.log(`   Competition: "${competitionName}"`);
  console.log(`   Mode:        ${dryRun ? "DRY RUN (no writes)" : "WRITE"}`);
  console.log(`   Champions:   ${championsFile}`);
  console.log("");

  // ── Load original champions (membershipId → teamId) ──────────────────────
  let champions: Record<string, string | null> = {};
  try {
    const raw = readFileSync(championsFile, "utf8");
    const parsed = JSON.parse(raw) as ChampionsFile;
    champions = parsed.champions ?? {};
  } catch (e) {
    console.error(`❌ Could not read champions file "${championsFile}". Run extract-original-champions.sh first.`);
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
  console.log(`   Loaded ${Object.keys(champions).length} original champion pick(s).`);
  console.log("");

  const competition = await prisma.competition.findUnique({
    where: { name: competitionName },
    select: { id: true, name: true, knockoutReentryOpenAt: true },
  });
  if (!competition) {
    console.error(`❌ Competition "${competitionName}" not found.`);
    process.exit(1);
  }

  // ── Reference data shared across polls ───────────────────────────────────
  const teams = await prisma.team.findMany({ select: { id: true, code: true } });
  const teamCodeById = new Map(teams.map((t) => [t.id, t.code]));
  const validTeamIds = new Set(teams.map((t) => t.id));

  const allKnockoutMatches = await prisma.match.findMany({
    where: { competitionId: competition.id, stage: { not: "GROUP" } },
    select: { id: true, matchNumber: true, stage: true, homeTeamId: true, awayTeamId: true, placeholderHome: true, placeholderAway: true },
    orderBy: { matchNumber: "asc" },
  });
  const knockoutInputs: BracketMatchInput[] = allKnockoutMatches.map((m) => ({
    id: m.id,
    matchNumber: m.matchNumber,
    stage: m.stage,
    homeTeamId: m.homeTeamId,
    awayTeamId: m.awayTeamId,
    placeholderHome: m.placeholderHome,
    placeholderAway: m.placeholderAway,
  }));
  const r32Matches = allKnockoutMatches
    .filter((m) => m.stage === "ROUND_OF_32")
    .map((m) => ({ placeholderHome: m.placeholderHome, placeholderAway: m.placeholderAway }));

  // ── Target polls: those never fixed up (no R16+ advancement) ─────────────
  const polls = await prisma.cupPrediction.findMany({
    where: {
      competitionId: competition.id,
      advancementPredictions: { none: { stage: { in: R16_ONWARD_STAGES } } },
    },
    select: {
      id: true,
      membershipId: true,
      membership: {
        select: {
          displayName: true,
          user: { select: { email: true } },
          league: { select: { name: true } },
        },
      },
      matchPredictions: {
        where: { match: { stage: "GROUP" } },
        select: {
          predictedHomeScore: true,
          predictedAwayScore: true,
          match: { select: { homeTeamId: true, awayTeamId: true, group: true } },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  console.log(`📋 Polls not fixed up: ${polls.length}`);
  console.log("");

  let refilled = 0;
  let anchored = 0;
  let randomFallback = 0;
  let skipped = 0;

  for (const poll of polls) {
    const who = `${poll.membership.user.email ?? "(no email)"} / "${poll.membership.displayName}" / league="${poll.membership.league.name}"`;

    // 1. Rebuild this poll's group standings from its (trusted) group match preds.
    const groupScores: MatchScore[] = [];
    for (const mp of poll.matchPredictions) {
      const m = mp.match;
      if (!m.homeTeamId || !m.awayTeamId || !m.group) continue;
      groupScores.push({
        matchId: "",
        homeTeamId: m.homeTeamId,
        awayTeamId: m.awayTeamId,
        homeScore: mp.predictedHomeScore,
        awayScore: mp.predictedAwayScore,
        group: m.group,
      });
    }
    const standings = computeGroupStandingsFromScores(groupScores, teamCodeById);
    const r32PlaceholderMap = buildR32PlaceholderMapping(standings, r32Matches);

    // 2. Resolve the anchor (original champion), if it qualifies in this poll.
    const rawAnchor = champions[poll.membershipId] ?? null;
    const r32TeamSet = new Set(r32PlaceholderMap.values());
    let anchorTeamId: string | null = null;
    if (rawAnchor && validTeamIds.has(rawAnchor) && r32TeamSet.has(rawAnchor)) {
      anchorTeamId = rawAnchor;
    }

    // 3. Simulate (seeded per-poll so DRY_RUN == real run).
    const rand = mulberry32(hashStringToUint32(poll.id) ^ globalSeed);
    const sim = simulateBracket(knockoutInputs, r32PlaceholderMap, anchorTeamId, rand);

    if (!sim) {
      skipped++;
      console.warn(`   ⚠️  SKIP (bracket unresolved — incomplete group predictions?): ${who}`);
      continue;
    }

    if (anchorTeamId) anchored++;
    else {
      randomFallback++;
      const reason = !rawAnchor
        ? "no champion in backup"
        : !validTeamIds.has(rawAnchor)
          ? "champion teamId unknown"
          : "champion didn't qualify in this poll's R32";
      console.warn(`   ⚠️  RANDOM champion (${reason}): ${who}`);
    }

    // 4. Build the rows to persist.
    const matchPredictionData = sim.matches.map((s) => ({
      matchId: s.matchId,
      predictedHomeScore: s.homeScore,
      predictedAwayScore: s.awayScore,
      predictedHomeTeamId: s.homeTeamId,
      predictedAwayTeamId: s.awayTeamId,
      predictedAdvancingTeamId: s.advancerId,
    }));

    // Advancement = teams playing each R16+ stage (excludes R32 & THIRD_PLACE),
    // mirroring the wizard. Dedup per (stage, teamId).
    const advSeen = new Set<string>();
    const advancementData: { stage: MatchStage; teamId: string }[] = [];
    for (const s of sim.matches) {
      if (!ADVANCEMENT_STAGE_SET.has(s.stage)) continue;
      for (const teamId of [s.homeTeamId, s.awayTeamId]) {
        const key = `${s.stage}:${teamId}`;
        if (advSeen.has(key)) continue;
        advSeen.add(key);
        advancementData.push({ stage: s.stage as MatchStage, teamId });
      }
    }

    const tournamentData: { type: "CHAMPION" | "RUNNER_UP" | "THIRD_PLACE"; teamId: string }[] = [
      { type: "CHAMPION", teamId: sim.championId },
      { type: "RUNNER_UP", teamId: sim.runnerUpId },
    ];
    if (sim.thirdPlaceId) tournamentData.push({ type: "THIRD_PLACE", teamId: sim.thirdPlaceId });

    if (!dryRun) {
      await prisma.$transaction(async (tx) => {
        for (const mp of matchPredictionData) {
          await tx.matchPrediction.upsert({
            where: { cupPredictionId_matchId: { cupPredictionId: poll.id, matchId: mp.matchId } },
            update: {
              predictedHomeScore: mp.predictedHomeScore,
              predictedAwayScore: mp.predictedAwayScore,
              predictedHomeTeamId: mp.predictedHomeTeamId,
              predictedAwayTeamId: mp.predictedAwayTeamId,
              predictedAdvancingTeamId: mp.predictedAdvancingTeamId,
            },
            create: {
              cupPredictionId: poll.id,
              matchId: mp.matchId,
              predictedHomeScore: mp.predictedHomeScore,
              predictedAwayScore: mp.predictedAwayScore,
              predictedHomeTeamId: mp.predictedHomeTeamId,
              predictedAwayTeamId: mp.predictedAwayTeamId,
              predictedAdvancingTeamId: mp.predictedAdvancingTeamId,
            },
          });
        }

        // Replace only R16+ advancement (R32 advancement is group-derived → kept).
        await tx.advancementPrediction.deleteMany({
          where: { cupPredictionId: poll.id, stage: { in: R16_ONWARD_STAGES } },
        });
        if (advancementData.length > 0) {
          await tx.advancementPrediction.createMany({
            data: advancementData.map((a) => ({
              cupPredictionId: poll.id,
              stage: a.stage,
              teamId: a.teamId,
            })),
          });
        }

        for (const tp of tournamentData) {
          await tx.tournamentPrediction.upsert({
            where: { cupPredictionId_type: { cupPredictionId: poll.id, type: tp.type } },
            update: { teamId: tp.teamId, playerId: null },
            create: { cupPredictionId: poll.id, type: tp.type, teamId: tp.teamId },
          });
        }
      });
    }

    refilled++;
    const champCode = teamCodeById.get(sim.championId) ?? sim.championId;
    const runnerCode = teamCodeById.get(sim.runnerUpId) ?? sim.runnerUpId;
    console.log(
      `   ${dryRun ? "would refill" : "refilled"}: ${who}  → champion=${champCode} runnerUp=${runnerCode}` +
        `${anchorTeamId ? " (anchored)" : " (random)"}`,
    );
  }

  // ── Report ───────────────────────────────────────────────────────────────
  console.log("");
  console.log(`📝 ${dryRun ? "Would refill" : "Refilled"}: ${refilled}`);
  console.log(`   ↳ anchored to original champion: ${anchored}`);
  console.log(`   ↳ fully random (no usable champion): ${randomFallback}`);
  console.log(`   ↳ skipped (unresolved bracket):  ${skipped}`);
  console.log("");
  console.log(`🛡️  Untouched: group match predictions, GroupPositionPrediction, ROUND_OF_32 advancement, GOLDEN_BOOT/BALL.`);
  if (dryRun) {
    console.log(`\nℹ️  DRY RUN — no changes written. Re-run without DRY_RUN to apply (same brackets; RNG is seeded per poll).`);
  } else {
    console.log(`\n✅ Refill complete. Re-score via your normal flow when ready.`);
  }
}

main()
  .catch((err) => {
    console.error("❌ Refill failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

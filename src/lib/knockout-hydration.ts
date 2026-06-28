/**
 * Hydrate `Match.homeTeamId` / `Match.awayTeamId` on knockout matches once the
 * teams that play them are determined by the actual tournament state.
 *
 *   - Round of 32: filled from the actual group standings once the entire
 *     group stage is complete, via the same `buildR32PlaceholderMapping`
 *     pipeline the wizard uses (so the FIFA Annex C third-place slot routing
 *     is applied consistently).
 *   - Round of 16 → Final + Third place: propagated from each completed source
 *     match's actual participants and result. Draws use `advancingTeamId`.
 *
 * The function is intentionally non-destructive: it only fills `null` slots
 * and NEVER overwrites a previously-set team. That means a manual
 * `assignKnockoutTeamAction` call (or a football-data.org sync that filled a
 * team in early) is always respected.
 *
 * Pure (no Prisma / IO) so it can be unit tested. The DB-side wrapper lives in
 * `applyKnockoutHydration` below.
 */

import { prisma } from "@/lib/prisma";
import {
  buildR32PlaceholderMapping,
  computeGroupStandingsFromScores,
  type MatchScore,
} from "@/lib/prediction-utils";

export interface HydrationMatchInput {
  id: string;
  matchNumber: number;
  stage: string;
  group: string | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
  placeholderHome: string | null;
  placeholderAway: string | null;
  homeScore: number | null;
  awayScore: number | null;
  advancingTeamId: string | null;
}

export interface HydrationUpdate {
  matchId: string;
  homeTeamId?: string;
  awayTeamId?: string;
}

const WINNER_MATCH_RE = /^Winner Match (\d+)$/i;
const LOSER_MATCH_RE = /^Loser Match (\d+)$/i;

const PROPAGATION_STAGES = [
  "ROUND_OF_16",
  "QUARTER_FINAL",
  "SEMI_FINAL",
  "THIRD_PLACE",
  "FINAL",
];

export function computeKnockoutHydration(
  matches: HydrationMatchInput[],
  teamCodeById: Map<string, string>,
): HydrationUpdate[] {
  const groupMatches = matches.filter((m) => m.stage === "GROUP");
  const groupStageComplete =
    groupMatches.length > 0 &&
    groupMatches.every((m) => m.homeScore !== null && m.awayScore !== null);

  const r32Matches = matches.filter((m) => m.stage === "ROUND_OF_32");
  const matchByNumber = new Map(matches.map((m) => [m.matchNumber, m]));

  const resolved = new Map<string, { home: string | null; away: string | null }>();
  for (const m of matches) {
    resolved.set(m.id, { home: m.homeTeamId, away: m.awayTeamId });
  }

  if (groupStageComplete) {
    const scores: MatchScore[] = [];
    for (const m of groupMatches) {
      if (!m.group || !m.homeTeamId || !m.awayTeamId) continue;
      if (m.homeScore === null || m.awayScore === null) continue;
      scores.push({
        matchId: m.id,
        homeTeamId: m.homeTeamId,
        awayTeamId: m.awayTeamId,
        homeScore: m.homeScore,
        awayScore: m.awayScore,
        group: m.group,
      });
    }
    const standings = computeGroupStandingsFromScores(scores, teamCodeById);
    const r32PlaceholderMap = buildR32PlaceholderMapping(standings, r32Matches);

    for (const m of r32Matches) {
      const slot = resolved.get(m.id)!;
      if (slot.home === null && m.placeholderHome) {
        const mapped = r32PlaceholderMap.get(m.placeholderHome);
        if (mapped) slot.home = mapped;
      }
      if (slot.away === null && m.placeholderAway) {
        const mapped = r32PlaceholderMap.get(m.placeholderAway);
        if (mapped) slot.away = mapped;
      }
    }
  }

  for (const stage of PROPAGATION_STAGES) {
    const stageMatches = matches.filter((m) => m.stage === stage);
    for (const m of stageMatches) {
      const slot = resolved.get(m.id)!;
      for (const side of ["home", "away"] as const) {
        if (slot[side] !== null) continue;
        const placeholder = side === "home" ? m.placeholderHome : m.placeholderAway;
        if (!placeholder) continue;

        const winnerMatch = WINNER_MATCH_RE.exec(placeholder);
        const loserMatch = winnerMatch ? null : LOSER_MATCH_RE.exec(placeholder);
        if (!winnerMatch && !loserMatch) continue;

        const sourceNum = parseInt((winnerMatch ?? loserMatch!)[1]);
        const source = matchByNumber.get(sourceNum);
        if (!source) continue;
        if (source.homeScore === null || source.awayScore === null) continue;

        const sourceResolved = resolved.get(source.id);
        if (!sourceResolved?.home || !sourceResolved?.away) continue;

        const sHome = sourceResolved.home;
        const sAway = sourceResolved.away;

        let winner: string | null = null;
        let loser: string | null = null;
        if (source.homeScore > source.awayScore) {
          winner = sHome;
          loser = sAway;
        } else if (source.awayScore > source.homeScore) {
          winner = sAway;
          loser = sHome;
        } else if (source.advancingTeamId === sHome) {
          winner = sHome;
          loser = sAway;
        } else if (source.advancingTeamId === sAway) {
          winner = sAway;
          loser = sHome;
        } else {
          continue;
        }

        slot[side] = winnerMatch ? winner : loser;
      }
    }
  }

  const updates: HydrationUpdate[] = [];
  for (const m of matches) {
    if (m.stage === "GROUP") continue;
    const slot = resolved.get(m.id)!;
    const upd: HydrationUpdate = { matchId: m.id };
    let changed = false;
    if (m.homeTeamId === null && slot.home !== null) {
      upd.homeTeamId = slot.home;
      changed = true;
    }
    if (m.awayTeamId === null && slot.away !== null) {
      upd.awayTeamId = slot.away;
      changed = true;
    }
    if (changed) updates.push(upd);
  }
  return updates;
}

export async function applyKnockoutHydration(competitionId: string): Promise<number> {
  const matches = await prisma.match.findMany({
    where: { competitionId },
    select: {
      id: true,
      matchNumber: true,
      stage: true,
      group: true,
      homeTeamId: true,
      awayTeamId: true,
      placeholderHome: true,
      placeholderAway: true,
      homeScore: true,
      awayScore: true,
      advancingTeamId: true,
    },
    orderBy: { matchNumber: "asc" },
  });

  const teams = await prisma.team.findMany({ select: { id: true, code: true } });
  const teamCodeById = new Map(teams.map((t) => [t.id, t.code]));

  const updates = computeKnockoutHydration(matches, teamCodeById);
  if (updates.length === 0) return 0;

  await prisma.$transaction(
    updates.map((u) =>
      prisma.match.update({
        where: { id: u.matchId },
        data: {
          ...(u.homeTeamId ? { homeTeamId: u.homeTeamId } : {}),
          ...(u.awayTeamId ? { awayTeamId: u.awayTeamId } : {}),
        },
      }),
    ),
  );

  return updates.length;
}

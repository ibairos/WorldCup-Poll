import { prisma } from "@/lib/prisma";
import { countThirdPlaceSlotsFromMatches, deriveR32Teams } from "@/lib/prediction-utils";
import { adaptAndComputeStandings } from "./group-scoring";

type ScoringRuleMap = Map<string, number>;

export interface AdvancementPredictionRow {
  id: string;
  stage: string;
  teamId: string;
  pointsEarned: number;
}

/**
 * Pure function: given the set of teams that have actually advanced to each
 * knockout stage, the existing advancement predictions, and the scoring rules,
 * return the list of prediction rows whose `pointsEarned` should be updated.
 *
 * Returns a diff (only rows whose points have actually changed) so the caller
 * can decide how to persist the change.
 */
export function evaluateAdvancementUpdates(
  advancedTeams: Map<string, Set<string>>,
  predictions: AdvancementPredictionRow[],
  rules: ScoringRuleMap,
): { id: string; pointsEarned: number }[] {
  const updates: { id: string; pointsEarned: number }[] = [];

  for (const pred of predictions) {
    const teams = advancedTeams.get(pred.stage);
    const ruleName = `ADVANCEMENT_${pred.stage}`;
    const rulePoints = rules.get(ruleName) ?? 0;
    const earned = teams && teams.has(pred.teamId) ? rulePoints : 0;

    if (earned !== pred.pointsEarned) {
      updates.push({ id: pred.id, pointsEarned: earned });
    }
  }

  return updates;
}

export async function scoreAdvancementPredictions(
  competitionId: string,
  rules: ScoringRuleMap
): Promise<number> {
  // For R16 onward, a team "reached" a stage as soon as its match at that stage
  // has both participants known — we don't wait for kickoff. The pairing at
  // R16+ is fully determined by the previous match's actual result, so once
  // Match.homeTeamId / Match.awayTeamId are hydrated the advancement is
  // settled. R32 is different: its participants depend on cross-group
  // third-place ranking, so it stays gated on `groupStageComplete` below.
  const knockoutMatches = await prisma.match.findMany({
    where: { competitionId, stage: { not: "GROUP" } },
    select: { stage: true, homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true, homePenaltyScore: true, awayPenaltyScore: true },
    orderBy: { matchNumber: "asc" },
  });

  const advancedTeams = new Map<string, Set<string>>();

  for (const m of knockoutMatches) {
    if (m.stage === "ROUND_OF_32") continue;
    if (!m.homeTeamId || !m.awayTeamId) continue;

    const stage = m.stage as string;
    if (!advancedTeams.has(stage)) advancedTeams.set(stage, new Set());
    advancedTeams.get(stage)!.add(m.homeTeamId);
    advancedTeams.get(stage)!.add(m.awayTeamId);
  }

  const allGroupMatches = await prisma.match.findMany({
    where: { competitionId, stage: "GROUP" },
    select: { group: true, homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true },
    orderBy: { matchNumber: "asc" },
  });

  // R32 advancement can only be settled once the ENTIRE group stage is
  // complete: the 8 best third-placed teams are ranked cross-group, so no
  // group's qualifiers are final until every group match has a result.
  const groupStageComplete =
    allGroupMatches.length > 0 &&
    allGroupMatches.every((m) => m.homeScore !== null && m.awayScore !== null);

  const groupMatches = allGroupMatches.filter((m) => m.homeScore !== null);

  const teams = await prisma.team.findMany({
    select: { id: true, code: true },
  });
  const teamCodeById = new Map(teams.map((t) => [t.id, t.code]));

  const r32Matches = await prisma.match.findMany({
    where: { competitionId, stage: "ROUND_OF_32" },
    select: { placeholderHome: true, placeholderAway: true },
    orderBy: { matchNumber: "asc" },
  });
  const slotCount = countThirdPlaceSlotsFromMatches(r32Matches);

  // Only credit R32 advancement once the group stage is fully complete. The
  // group standings include every team that has played any match, so deriving
  // R32 teams mid-group-stage would prematurely award points based on
  // provisional standings. The `=== 32` check is kept as a secondary guard.
  if (groupStageComplete) {
    const groupStandings = adaptAndComputeStandings(groupMatches, teamCodeById);
    const r32TeamIds = deriveR32Teams(groupStandings, slotCount);
    const r32Teams = new Set(r32TeamIds);

    if (r32Teams.size === 32) {
      advancedTeams.set("ROUND_OF_32", r32Teams);
    }
  }

  const predictions = await prisma.advancementPrediction.findMany({
    where: { cupPrediction: { competitionId } },
  });

  const updates = evaluateAdvancementUpdates(advancedTeams, predictions, rules);

  if (updates.length > 0) {
    await prisma.$transaction(
      updates.map((u) =>
        prisma.advancementPrediction.update({
          where: { id: u.id },
          data: { pointsEarned: u.pointsEarned },
        })
      )
    );
  }

  return updates.length;
}

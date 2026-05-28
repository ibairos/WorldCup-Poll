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
  const completedMatches = await prisma.match.findMany({
    where: { competitionId, homeScore: { not: null }, stage: { not: "GROUP" } },
    select: { stage: true, homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true, homePenaltyScore: true, awayPenaltyScore: true },
    orderBy: { matchNumber: "asc" },
  });

  const advancedTeams = new Map<string, Set<string>>();

  for (const m of completedMatches) {
    if (!m.homeTeamId || !m.awayTeamId) continue;

    const stage = m.stage as string;
    if (!advancedTeams.has(stage)) advancedTeams.set(stage, new Set());
    advancedTeams.get(stage)!.add(m.homeTeamId);
    advancedTeams.get(stage)!.add(m.awayTeamId);
  }

  const groupMatches = await prisma.match.findMany({
    where: { competitionId, stage: "GROUP", homeScore: { not: null } },
    select: { group: true, homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true },
    orderBy: { matchNumber: "asc" },
  });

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

  const groupStandings = adaptAndComputeStandings(groupMatches, teamCodeById);
  const r32TeamIds = deriveR32Teams(groupStandings, slotCount);
  const r32Teams = new Set(r32TeamIds);

  if (r32Teams.size === 32) {
    advancedTeams.set("ROUND_OF_32", r32Teams);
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

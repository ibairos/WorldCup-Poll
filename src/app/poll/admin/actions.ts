"use server";

import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-utils";
import {
  enterMatchResultSchema,
  lockPredictionsSchema,
  assignKnockoutTeamSchema,
  setTournamentResultSchema,
  enterGoalSchema,
  deleteGoalSchema,
} from "@/lib/validation/admin";
import { revalidatePath } from "next/cache";
import { scoreMatchPredictions, recalculateCupPredictionTotals, scoreAllForCompetition } from "@/lib/scoring-engine";

export async function enterMatchResultAction(data: {
  matchId: string;
  homeScore: number;
  awayScore: number;
  homePenaltyScore?: number;
  awayPenaltyScore?: number;
}): Promise<{ error: string | null }> {
  try {
    await requireAdmin();

    const parsed = enterMatchResultSchema.safeParse(data);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
    }

    const { matchId, homeScore, awayScore, homePenaltyScore, awayPenaltyScore } = parsed.data;

    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) {
      return { error: "Match not found." };
    }

    const updatedMatch = await prisma.match.update({
      where: { id: matchId },
      data: {
        homeScore,
        awayScore,
        homePenaltyScore: homePenaltyScore ?? null,
        awayPenaltyScore: awayPenaltyScore ?? null,
      },
    });

    await scoreMatchPredictions(matchId);
    await recalculateCupPredictionTotals(updatedMatch.competitionId);

    revalidatePath("/poll");
    return { error: null };
  } catch (e) {
    if (e instanceof Error && e.message === "Forbidden") {
      return { error: "Only site admins can enter match results." };
    }
    if (e instanceof Error && e.message === "Unauthorized") {
      return { error: "You must be signed in." };
    }
    return { error: "Something went wrong." };
  }
}

export async function lockPredictionsAction(data: {
  competitionId: string;
}): Promise<{ error: string | null }> {
  try {
    await requireAdmin();

    const parsed = lockPredictionsSchema.safeParse(data);
    if (!parsed.success) {
      return { error: "Invalid input." };
    }

    const { competitionId } = parsed.data;

    const competition = await prisma.competition.findUnique({ where: { id: competitionId } });
    if (!competition) {
      return { error: "Competition not found." };
    }

    await prisma.competition.update({
      where: { id: competitionId },
      data: { predictionsLockedAt: new Date() },
    });

    revalidatePath("/poll");
    return { error: null };
  } catch (e) {
    if (e instanceof Error && e.message === "Forbidden") {
      return { error: "Only site admins can lock predictions." };
    }
    if (e instanceof Error && e.message === "Unauthorized") {
      return { error: "You must be signed in." };
    }
    return { error: "Something went wrong." };
  }
}

export async function unlockPredictionsAction(data: {
  competitionId: string;
}): Promise<{ error: string | null }> {
  try {
    await requireAdmin();

    const parsed = lockPredictionsSchema.safeParse(data);
    if (!parsed.success) {
      return { error: "Invalid input." };
    }

    const { competitionId } = parsed.data;

    const competition = await prisma.competition.findUnique({ where: { id: competitionId } });
    if (!competition) {
      return { error: "Competition not found." };
    }

    await prisma.competition.update({
      where: { id: competitionId },
      data: { predictionsLockedAt: null },
    });

    revalidatePath("/poll");
    return { error: null };
  } catch (e) {
    if (e instanceof Error && e.message === "Forbidden") {
      return { error: "Only site admins can unlock predictions." };
    }
    if (e instanceof Error && e.message === "Unauthorized") {
      return { error: "You must be signed in." };
    }
    return { error: "Something went wrong." };
  }
}

export async function assignKnockoutTeamAction(data: {
  matchId: string;
  homeTeamId?: string;
  awayTeamId?: string;
}): Promise<{ error: string | null }> {
  try {
    await requireAdmin();

    const parsed = assignKnockoutTeamSchema.safeParse(data);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
    }

    const { matchId, homeTeamId, awayTeamId } = parsed.data;

    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) {
      return { error: "Match not found." };
    }

    if (match.stage === "GROUP") {
      return { error: "Cannot assign teams to group stage matches." };
    }

    const updateData: { homeTeamId?: string; awayTeamId?: string } = {};
    if (homeTeamId) updateData.homeTeamId = homeTeamId;
    if (awayTeamId) updateData.awayTeamId = awayTeamId;

    if (Object.keys(updateData).length === 0) {
      return { error: "At least one team must be provided." };
    }

    await prisma.match.update({
      where: { id: matchId },
      data: updateData,
    });

    revalidatePath("/poll");
    return { error: null };
  } catch (e) {
    if (e instanceof Error && e.message === "Forbidden") {
      return { error: "Only site admins can assign knockout teams." };
    }
    if (e instanceof Error && e.message === "Unauthorized") {
      return { error: "You must be signed in." };
    }
    return { error: "Something went wrong." };
  }
}

export async function setTournamentResultAction(data: {
  competitionId: string;
  type: "CHAMPION" | "GOLDEN_BOOT" | "GOLDEN_BALL";
  teamId?: string;
  playerId?: string;
}): Promise<{ error: string | null }> {
  try {
    await requireAdmin();

    const parsed = setTournamentResultSchema.safeParse(data);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
    }

    const { competitionId, type, teamId, playerId } = parsed.data;

    const competition = await prisma.competition.findUnique({ where: { id: competitionId } });
    if (!competition) {
      return { error: "Competition not found." };
    }

    if (type === "CHAMPION" && !teamId) {
      return { error: "CHAMPION requires a teamId." };
    }
    if ((type === "GOLDEN_BOOT" || type === "GOLDEN_BALL") && !playerId) {
      return { error: `${type} requires a playerId.` };
    }

    await prisma.tournamentResult.upsert({
      where: { competitionId_type: { competitionId, type } },
      update: { teamId: teamId ?? null, playerId: playerId ?? null },
      create: { competitionId, type, teamId: teamId ?? null, playerId: playerId ?? null },
    });

    revalidatePath("/poll");
    return { error: null };
  } catch (e) {
    if (e instanceof Error && e.message === "Forbidden") {
      return { error: "Only site admins can set tournament results." };
    }
    if (e instanceof Error && e.message === "Unauthorized") {
      return { error: "You must be signed in." };
    }
    return { error: "Something went wrong." };
  }
}

export async function rescoreCompetitionAction(data: {
  competitionId: string;
}): Promise<{
  error: string | null;
  result: { matchPredictionsUpdated: number; groupPositionUpdated: number; advancementUpdated: number; tournamentUpdated: number; totalsUpdated: number } | null;
}> {
  try {
    await requireAdmin();

    const competition = await prisma.competition.findUnique({ where: { id: data.competitionId } });
    if (!competition) {
      return { error: "Competition not found.", result: null };
    }

    const result = await scoreAllForCompetition(data.competitionId);

    revalidatePath("/poll");
    return { error: null, result };
  } catch (e) {
    if (e instanceof Error && e.message === "Forbidden") {
      return { error: "Only site admins can trigger rescoring.", result: null };
    }
    if (e instanceof Error && e.message === "Unauthorized") {
      return { error: "You must be signed in.", result: null };
    }
    return { error: "Something went wrong.", result: null };
  }
}

export async function enterGoalAction(data: {
  matchId: string;
  playerId: string;
  minute: number;
  type: "NORMAL" | "OWN_GOAL" | "PENALTY" | "PENALTY_SHOOTOUT";
}): Promise<{ error: string | null }> {
  try {
    await requireAdmin();

    const parsed = enterGoalSchema.safeParse(data);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
    }

    const { matchId, playerId, minute, type } = parsed.data;

    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) {
      return { error: "Match not found." };
    }

    const player = await prisma.player.findUnique({ where: { id: playerId } });
    if (!player) {
      return { error: "Player not found." };
    }

    await prisma.goal.create({
      data: { matchId, playerId, minute, type },
    });

    revalidatePath("/poll");
    return { error: null };
  } catch (e) {
    if (e instanceof Error && e.message === "Forbidden") {
      return { error: "Only site admins can enter goals." };
    }
    if (e instanceof Error && e.message === "Unauthorized") {
      return { error: "You must be signed in." };
    }
    return { error: "Something went wrong." };
  }
}

export async function deleteGoalAction(data: {
  goalId: string;
}): Promise<{ error: string | null }> {
  try {
    await requireAdmin();

    const parsed = deleteGoalSchema.safeParse(data);
    if (!parsed.success) {
      return { error: "Invalid input." };
    }

    const goal = await prisma.goal.findUnique({ where: { id: data.goalId } });
    if (!goal) {
      return { error: "Goal not found." };
    }

    await prisma.goal.delete({ where: { id: data.goalId } });

    revalidatePath("/poll");
    return { error: null };
  } catch (e) {
    if (e instanceof Error && e.message === "Forbidden") {
      return { error: "Only site admins can delete goals." };
    }
    if (e instanceof Error && e.message === "Unauthorized") {
      return { error: "You must be signed in." };
    }
    return { error: "Something went wrong." };
  }
}

export async function getGoalsForMatchAction(matchId: string) {
  await requireAdmin();

  const goals = await prisma.goal.findMany({
    where: { matchId },
    include: {
      player: {
        select: { name: true, number: true, team: { select: { code: true } } },
      },
    },
    orderBy: { minute: "asc" },
  });

  return goals;
}

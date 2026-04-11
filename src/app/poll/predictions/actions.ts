"use server";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { handleActionError, isCompetitionLocked, assertNotLocked } from "@/lib/action-utils";
import {
  createCupPredictionSchema,
  submitFullCupPredictionSchema,
} from "@/lib/validation/prediction";
import { revalidatePath } from "next/cache";
import type { MatchStage, TournamentPredictionType } from "@prisma/client";

const cupPredictionBaseInclude = {
  membership: { select: { userId: true, leagueId: true, displayName: true } },
  competition: { select: { id: true, name: true, predictionsLockedAt: true } },
  groupPositionPredictions: {
    include: {
      firstPlaceTeam: { select: { id: true, name: true, code: true } },
      secondPlaceTeam: { select: { id: true, name: true, code: true } },
      thirdPlaceTeam: { select: { id: true, name: true, code: true } },
      fourthPlaceTeam: { select: { id: true, name: true, code: true } },
    },
    orderBy: { group: "asc" as const },
  },
  advancementPredictions: {
    include: { team: { select: { id: true, name: true, code: true } } },
    orderBy: { stage: "asc" as const },
  },
  tournamentPredictions: {
    include: {
      team: { select: { id: true, name: true, code: true } },
      player: { select: { id: true, name: true, teamId: true } },
    },
  },
};

async function verifyMembershipOwnership(userId: string, cupPredictionId: string) {
  const cupPrediction = await prisma.cupPrediction.findUnique({
    where: { id: cupPredictionId },
    include: {
      membership: { select: { userId: true, leagueId: true } },
      competition: { select: { id: true, predictionsLockedAt: true } },
    },
  });

  if (!cupPrediction) {
    throw new Error("CupPrediction not found.");
  }

  if (cupPrediction.membership.userId !== userId) {
    throw new Error("You do not own this prediction.");
  }

  if (isCompetitionLocked(cupPrediction.competition)) {
    throw new Error("Predictions are locked for this competition.");
  }

  return cupPrediction;
}

function handlePredictionError(e: unknown): string {
  if (e instanceof Error) {
    const knownMessages = [
      "Predictions are locked for this competition.",
      "You do not own this prediction.",
      "CupPrediction not found.",
      "Competition not found.",
    ];
    if (knownMessages.includes(e.message)) {
      return e.message;
    }
  }
  return handleActionError(e);
}

export async function createCupPredictionAction(data: {
  leagueId: string;
  competitionId: string;
}): Promise<{ error: string | null; cupPredictionId: string | null }> {
  try {
    const user = await requireAuth();

    const parsed = createCupPredictionSchema.safeParse(data);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Invalid input.", cupPredictionId: null };
    }

    const { leagueId, competitionId } = parsed.data;

    const membership = await prisma.leagueMembership.findUnique({
      where: { userId_leagueId: { userId: user.id, leagueId } },
    });

    if (!membership) {
      return { error: "You are not a member of this league.", cupPredictionId: null };
    }

    await assertNotLocked(competitionId);

    const existing = await prisma.cupPrediction.findUnique({
      where: { membershipId_competitionId: { membershipId: membership.id, competitionId } },
    });

    if (existing) {
      return { error: null, cupPredictionId: existing.id };
    }

    const cupPrediction = await prisma.cupPrediction.create({
      data: {
        membershipId: membership.id,
        competitionId,
      },
    });

    revalidatePath(`/poll/leagues/${leagueId}`);
    return { error: null, cupPredictionId: cupPrediction.id };
  } catch (e) {
    return { error: handlePredictionError(e), cupPredictionId: null };
  }
}

export async function getCupPredictionAction(cupPredictionId: string) {
  try {
    const user = await requireAuth();

    const cupPrediction = await prisma.cupPrediction.findUnique({
      where: { id: cupPredictionId },
      include: {
        ...cupPredictionBaseInclude,
        matchPredictions: {
          include: { match: { select: { id: true, matchNumber: true, stage: true, group: true, homeTeamId: true, awayTeamId: true } } },
          orderBy: { match: { matchNumber: "asc" } },
        },
      },
    });

    if (!cupPrediction) {
      return { error: "Prediction not found.", data: null };
    }

    if (cupPrediction.membership.userId !== user.id) {
      return { error: "You do not own this prediction.", data: null };
    }

    return { error: null, data: cupPrediction };
  } catch (e) {
    return { error: handleActionError(e), data: null };
  }
}

export async function viewCupPredictionAction(cupPredictionId: string, leagueId?: string) {
  try {
    const user = await requireAuth();

    const cupPrediction = await prisma.cupPrediction.findUnique({
      where: { id: cupPredictionId },
      include: {
        ...cupPredictionBaseInclude,
        matchPredictions: {
          include: {
            match: {
              select: {
                id: true, matchNumber: true, stage: true, group: true,
                homeTeamId: true, awayTeamId: true,
                homeTeam: { select: { id: true, name: true, code: true } },
                awayTeam: { select: { id: true, name: true, code: true } },
                placeholderHome: true, placeholderAway: true,
              },
            },
            predictedHomeTeam: { select: { id: true, code: true } },
            predictedAwayTeam: { select: { id: true, code: true } },
            predictedAdvancingTeam: { select: { id: true, code: true } },
          },
          orderBy: { match: { matchNumber: "asc" } },
        },
      },
    });

    if (!cupPrediction) {
      return { error: "Prediction not found.", data: null };
    }

    const isOwner = cupPrediction.membership.userId === user.id;

    if (!isCompetitionLocked(cupPrediction.competition) && !isOwner) {
      return { error: "Predictions are not yet locked. You cannot view others' predictions.", data: null };
    }

    const predictionLeagueId = cupPrediction.membership.leagueId;
    if (leagueId && leagueId !== predictionLeagueId) {
      return { error: "Prediction does not belong to this league.", data: null };
    }

    const viewerMembership = await prisma.leagueMembership.findUnique({
      where: { userId_leagueId: { userId: user.id, leagueId: predictionLeagueId } },
    });

    if (!viewerMembership) {
      return { error: "You must be a member of this league to view predictions.", data: null };
    }

    return { error: null, data: cupPrediction };
  } catch (e) {
    return { error: handleActionError(e), data: null };
  }
}

export async function submitFullCupPredictionAction(data: {
  leagueId: string;
  competitionId: string;
  matchPredictions: { matchId: string; predictedHomeScore: number; predictedAwayScore: number; predictedAdvancingTeamId?: string; predictedHomeTeamId?: string; predictedAwayTeamId?: string }[];
  groupPositionPredictions: {
    group: string;
    firstPlaceTeamId: string;
    secondPlaceTeamId: string;
    thirdPlaceTeamId: string;
    fourthPlaceTeamId: string;
  }[];
  advancementPredictions: { stage: string; teamId: string }[];
  tournamentPredictions: { type: string; teamId?: string; playerId?: string }[];
}): Promise<{ error: string | null; cupPredictionId: string | null }> {
  try {
    const user = await requireAuth();

    const parsed = submitFullCupPredictionSchema.safeParse(data);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Invalid input.", cupPredictionId: null };
    }

    const {
      leagueId,
      competitionId,
      matchPredictions,
      groupPositionPredictions,
      advancementPredictions,
      tournamentPredictions,
    } = parsed.data;

    const membership = await prisma.leagueMembership.findUnique({
      where: { userId_leagueId: { userId: user.id, leagueId } },
    });

    if (!membership) {
      return { error: "You are not a member of this league.", cupPredictionId: null };
    }

    await assertNotLocked(competitionId);

    const cupPredictionId = await prisma.$transaction(async (tx) => {
      const existing = await tx.cupPrediction.findUnique({
        where: { membershipId_competitionId: { membershipId: membership.id, competitionId } },
      });

      const cupPrediction = existing ?? await tx.cupPrediction.create({
        data: { membershipId: membership.id, competitionId },
      });

      const cpId = cupPrediction.id;

      for (const p of matchPredictions) {
        await tx.matchPrediction.upsert({
          where: { cupPredictionId_matchId: { cupPredictionId: cpId, matchId: p.matchId } },
          update: {
            predictedHomeScore: p.predictedHomeScore,
            predictedAwayScore: p.predictedAwayScore,
            predictedAdvancingTeamId: p.predictedAdvancingTeamId ?? null,
            predictedHomeTeamId: p.predictedHomeTeamId ?? null,
            predictedAwayTeamId: p.predictedAwayTeamId ?? null,
          },
          create: {
            cupPredictionId: cpId,
            matchId: p.matchId,
            predictedHomeScore: p.predictedHomeScore,
            predictedAwayScore: p.predictedAwayScore,
            predictedAdvancingTeamId: p.predictedAdvancingTeamId ?? null,
            predictedHomeTeamId: p.predictedHomeTeamId ?? null,
            predictedAwayTeamId: p.predictedAwayTeamId ?? null,
          },
        });
      }

      for (const p of groupPositionPredictions) {
        await tx.groupPositionPrediction.upsert({
          where: { cupPredictionId_group: { cupPredictionId: cpId, group: p.group } },
          update: {
            firstPlaceTeamId: p.firstPlaceTeamId,
            secondPlaceTeamId: p.secondPlaceTeamId,
            thirdPlaceTeamId: p.thirdPlaceTeamId,
            fourthPlaceTeamId: p.fourthPlaceTeamId,
          },
          create: {
            cupPredictionId: cpId,
            group: p.group,
            firstPlaceTeamId: p.firstPlaceTeamId,
            secondPlaceTeamId: p.secondPlaceTeamId,
            thirdPlaceTeamId: p.thirdPlaceTeamId,
            fourthPlaceTeamId: p.fourthPlaceTeamId,
          },
        });
      }

      await tx.advancementPrediction.deleteMany({ where: { cupPredictionId: cpId } });
      if (advancementPredictions.length > 0) {
        await tx.advancementPrediction.createMany({
          data: advancementPredictions.map((p) => ({
            cupPredictionId: cpId,
            stage: p.stage as MatchStage,
            teamId: p.teamId,
          })),
        });
      }

      for (const p of tournamentPredictions) {
        await tx.tournamentPrediction.upsert({
          where: {
            cupPredictionId_type: {
              cupPredictionId: cpId,
              type: p.type as TournamentPredictionType,
            },
          },
          update: { teamId: p.teamId ?? null, playerId: p.playerId ?? null },
          create: {
            cupPredictionId: cpId,
            type: p.type as TournamentPredictionType,
            teamId: p.teamId ?? null,
            playerId: p.playerId ?? null,
          },
        });
      }

      return cpId;
    });

    revalidatePath(`/poll/leagues/${leagueId}`);
    return { error: null, cupPredictionId };
  } catch (e) {
    return { error: handlePredictionError(e), cupPredictionId: null };
  }
}

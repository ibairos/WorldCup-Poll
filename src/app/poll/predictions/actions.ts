"use server";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import {
  createCupPredictionSchema,
  submitMatchPredictionsSchema,
  submitGroupPositionPredictionsSchema,
  submitAdvancementPredictionsSchema,
  submitTournamentPredictionsSchema,
  submitFullCupPredictionSchema,
} from "@/lib/validation/prediction";
import { revalidatePath } from "next/cache";

async function verifyMembershipOwnership(userId: string, cupPredictionId: string) {
  const cupPrediction = await prisma.cupPrediction.findUnique({
    where: { id: cupPredictionId },
    include: {
      membership: { select: { userId: true, leagueId: true } },
      competition: { select: { predictionsLockedAt: true } },
    },
  });

  if (!cupPrediction) {
    throw new Error("CupPrediction not found.");
  }

  if (cupPrediction.membership.userId !== userId) {
    throw new Error("You do not own this prediction.");
  }

  if (cupPrediction.competition.predictionsLockedAt && cupPrediction.competition.predictionsLockedAt <= new Date()) {
    throw new Error("Predictions are locked for this competition.");
  }

  return cupPrediction;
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

    const competition = await prisma.competition.findUnique({
      where: { id: competitionId },
    });

    if (!competition) {
      return { error: "Competition not found.", cupPredictionId: null };
    }

    if (competition.predictionsLockedAt && competition.predictionsLockedAt <= new Date()) {
      return { error: "Predictions are locked for this competition.", cupPredictionId: null };
    }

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
    if (e instanceof Error && e.message === "Unauthorized") {
      return { error: "You must be signed in.", cupPredictionId: null };
    }
    return { error: "Something went wrong.", cupPredictionId: null };
  }
}

export async function submitMatchPredictionsAction(data: {
  cupPredictionId: string;
  predictions: { matchId: string; predictedHomeScore: number; predictedAwayScore: number }[];
}): Promise<{ error: string | null }> {
  try {
    const user = await requireAuth();

    const parsed = submitMatchPredictionsSchema.safeParse(data);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
    }

    const { cupPredictionId, predictions } = parsed.data;

    await verifyMembershipOwnership(user.id, cupPredictionId);

    await prisma.$transaction(
      predictions.map((p) =>
        prisma.matchPrediction.upsert({
          where: { cupPredictionId_matchId: { cupPredictionId, matchId: p.matchId } },
          update: { predictedHomeScore: p.predictedHomeScore, predictedAwayScore: p.predictedAwayScore },
          create: {
            cupPredictionId,
            matchId: p.matchId,
            predictedHomeScore: p.predictedHomeScore,
            predictedAwayScore: p.predictedAwayScore,
          },
        })
      )
    );

    return { error: null };
  } catch (e) {
    if (e instanceof Error) {
      if (e.message === "Unauthorized") return { error: "You must be signed in." };
      if (e.message === "Predictions are locked for this competition.") return { error: e.message };
      if (e.message === "You do not own this prediction.") return { error: e.message };
      if (e.message === "CupPrediction not found.") return { error: e.message };
    }
    return { error: "Something went wrong." };
  }
}

export async function submitGroupPositionPredictionsAction(data: {
  cupPredictionId: string;
  predictions: {
    group: string;
    firstPlaceTeamId: string;
    secondPlaceTeamId: string;
    thirdPlaceTeamId: string;
    fourthPlaceTeamId: string;
  }[];
}): Promise<{ error: string | null }> {
  try {
    const user = await requireAuth();

    const parsed = submitGroupPositionPredictionsSchema.safeParse(data);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
    }

    const { cupPredictionId, predictions } = parsed.data;

    await verifyMembershipOwnership(user.id, cupPredictionId);

    await prisma.$transaction(
      predictions.map((p) =>
        prisma.groupPositionPrediction.upsert({
          where: { cupPredictionId_group: { cupPredictionId, group: p.group } },
          update: {
            firstPlaceTeamId: p.firstPlaceTeamId,
            secondPlaceTeamId: p.secondPlaceTeamId,
            thirdPlaceTeamId: p.thirdPlaceTeamId,
            fourthPlaceTeamId: p.fourthPlaceTeamId,
          },
          create: {
            cupPredictionId,
            group: p.group,
            firstPlaceTeamId: p.firstPlaceTeamId,
            secondPlaceTeamId: p.secondPlaceTeamId,
            thirdPlaceTeamId: p.thirdPlaceTeamId,
            fourthPlaceTeamId: p.fourthPlaceTeamId,
          },
        })
      )
    );

    return { error: null };
  } catch (e) {
    if (e instanceof Error) {
      if (e.message === "Unauthorized") return { error: "You must be signed in." };
      if (e.message === "Predictions are locked for this competition.") return { error: e.message };
      if (e.message === "You do not own this prediction.") return { error: e.message };
      if (e.message === "CupPrediction not found.") return { error: e.message };
    }
    return { error: "Something went wrong." };
  }
}

export async function submitAdvancementPredictionsAction(data: {
  cupPredictionId: string;
  predictions: { stage: string; teamId: string }[];
}): Promise<{ error: string | null }> {
  try {
    const user = await requireAuth();

    const parsed = submitAdvancementPredictionsSchema.safeParse(data);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
    }

    const { cupPredictionId, predictions } = parsed.data;

    await verifyMembershipOwnership(user.id, cupPredictionId);

    await prisma.$transaction([
      prisma.advancementPrediction.deleteMany({ where: { cupPredictionId } }),
      ...predictions.map((p) =>
        prisma.advancementPrediction.create({
          data: {
            cupPredictionId,
            stage: p.stage,
            teamId: p.teamId,
          },
        })
      ),
    ]);

    return { error: null };
  } catch (e) {
    if (e instanceof Error) {
      if (e.message === "Unauthorized") return { error: "You must be signed in." };
      if (e.message === "Predictions are locked for this competition.") return { error: e.message };
      if (e.message === "You do not own this prediction.") return { error: e.message };
      if (e.message === "CupPrediction not found.") return { error: e.message };
    }
    return { error: "Something went wrong." };
  }
}

export async function submitTournamentPredictionsAction(data: {
  cupPredictionId: string;
  predictions: { type: string; teamId?: string; playerId?: string }[];
}): Promise<{ error: string | null }> {
  try {
    const user = await requireAuth();

    const parsed = submitTournamentPredictionsSchema.safeParse(data);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
    }

    const { cupPredictionId, predictions } = parsed.data;

    await verifyMembershipOwnership(user.id, cupPredictionId);

    await prisma.$transaction(
      predictions.map((p) =>
        prisma.tournamentPrediction.upsert({
          where: { cupPredictionId_type: { cupPredictionId, type: p.type as "CHAMPION" | "GOLDEN_BOOT" | "GOLDEN_BALL" } },
          update: {
            teamId: p.teamId ?? null,
            playerId: p.playerId ?? null,
          },
          create: {
            cupPredictionId,
            type: p.type as "CHAMPION" | "GOLDEN_BOOT" | "GOLDEN_BALL",
            teamId: p.teamId ?? null,
            playerId: p.playerId ?? null,
          },
        })
      )
    );

    return { error: null };
  } catch (e) {
    if (e instanceof Error) {
      if (e.message === "Unauthorized") return { error: "You must be signed in." };
      if (e.message === "Predictions are locked for this competition.") return { error: e.message };
      if (e.message === "You do not own this prediction.") return { error: e.message };
      if (e.message === "CupPrediction not found.") return { error: e.message };
    }
    return { error: "Something went wrong." };
  }
}

export async function getCupPredictionAction(cupPredictionId: string) {
  try {
    const user = await requireAuth();

    const cupPrediction = await prisma.cupPrediction.findUnique({
      where: { id: cupPredictionId },
      include: {
        membership: { select: { userId: true, leagueId: true, displayName: true } },
        competition: { select: { id: true, name: true, predictionsLockedAt: true } },
        matchPredictions: {
          include: { match: { select: { id: true, matchNumber: true, stage: true, group: true, homeTeamId: true, awayTeamId: true } } },
          orderBy: { match: { matchNumber: "asc" } },
        },
        groupPositionPredictions: {
          include: {
            firstPlaceTeam: { select: { id: true, name: true, code: true } },
            secondPlaceTeam: { select: { id: true, name: true, code: true } },
            thirdPlaceTeam: { select: { id: true, name: true, code: true } },
            fourthPlaceTeam: { select: { id: true, name: true, code: true } },
          },
          orderBy: { group: "asc" },
        },
        advancementPredictions: {
          include: { team: { select: { id: true, name: true, code: true } } },
          orderBy: { stage: "asc" },
        },
        tournamentPredictions: {
          include: {
            team: { select: { id: true, name: true, code: true } },
            player: { select: { id: true, name: true, teamId: true } },
          },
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
    if (e instanceof Error && e.message === "Unauthorized") {
      return { error: "You must be signed in.", data: null };
    }
    return { error: "Something went wrong.", data: null };
  }
}

export async function viewCupPredictionAction(cupPredictionId: string) {
  try {
    await requireAuth();

    const cupPrediction = await prisma.cupPrediction.findUnique({
      where: { id: cupPredictionId },
      include: {
        membership: { select: { userId: true, leagueId: true, displayName: true } },
        competition: { select: { id: true, name: true, predictionsLockedAt: true } },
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
          },
          orderBy: { match: { matchNumber: "asc" } },
        },
        groupPositionPredictions: {
          include: {
            firstPlaceTeam: { select: { id: true, name: true, code: true } },
            secondPlaceTeam: { select: { id: true, name: true, code: true } },
            thirdPlaceTeam: { select: { id: true, name: true, code: true } },
            fourthPlaceTeam: { select: { id: true, name: true, code: true } },
          },
          orderBy: { group: "asc" },
        },
        advancementPredictions: {
          include: { team: { select: { id: true, name: true, code: true } } },
          orderBy: { stage: "asc" },
        },
        tournamentPredictions: {
          include: {
            team: { select: { id: true, name: true, code: true } },
            player: { select: { id: true, name: true, teamId: true } },
          },
        },
      },
    });

    if (!cupPrediction) {
      return { error: "Prediction not found.", data: null };
    }

    const isLocked = cupPrediction.competition.predictionsLockedAt
      && new Date(cupPrediction.competition.predictionsLockedAt) <= new Date();

    if (!isLocked) {
      return { error: "Predictions are not yet locked. You cannot view others' predictions.", data: null };
    }

    return { error: null, data: cupPrediction };
  } catch (e) {
    if (e instanceof Error && e.message === "Unauthorized") {
      return { error: "You must be signed in.", data: null };
    }
    return { error: "Something went wrong.", data: null };
  }
}

export async function submitFullCupPredictionAction(data: {
  leagueId: string;
  competitionId: string;
  matchPredictions: { matchId: string; predictedHomeScore: number; predictedAwayScore: number }[];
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

    const competition = await prisma.competition.findUnique({
      where: { id: competitionId },
    });

    if (!competition) {
      return { error: "Competition not found.", cupPredictionId: null };
    }

    if (competition.predictionsLockedAt && competition.predictionsLockedAt <= new Date()) {
      return { error: "Predictions are locked for this competition.", cupPredictionId: null };
    }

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
          update: { predictedHomeScore: p.predictedHomeScore, predictedAwayScore: p.predictedAwayScore },
          create: {
            cupPredictionId: cpId,
            matchId: p.matchId,
            predictedHomeScore: p.predictedHomeScore,
            predictedAwayScore: p.predictedAwayScore,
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
      for (const p of advancementPredictions) {
        await tx.advancementPrediction.create({
          data: {
            cupPredictionId: cpId,
            stage: p.stage as "ROUND_OF_32" | "ROUND_OF_16" | "QUARTER_FINAL" | "SEMI_FINAL" | "FINAL",
            teamId: p.teamId,
          },
        });
      }

      for (const p of tournamentPredictions) {
        await tx.tournamentPrediction.upsert({
          where: {
            cupPredictionId_type: {
              cupPredictionId: cpId,
              type: p.type as "CHAMPION" | "GOLDEN_BOOT" | "GOLDEN_BALL",
            },
          },
          update: { teamId: p.teamId ?? null, playerId: p.playerId ?? null },
          create: {
            cupPredictionId: cpId,
            type: p.type as "CHAMPION" | "GOLDEN_BOOT" | "GOLDEN_BALL",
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
    if (e instanceof Error && e.message === "Unauthorized") {
      return { error: "You must be signed in.", cupPredictionId: null };
    }
    return { error: "Something went wrong.", cupPredictionId: null };
  }
}

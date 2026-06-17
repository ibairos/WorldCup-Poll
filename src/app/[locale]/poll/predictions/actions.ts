"use server";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { handleActionError, isCompetitionLocked, assertNotLocked, assertEditableAndGetMode } from "@/lib/action-utils";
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

function handlePredictionError(e: unknown): string {
  if (e instanceof Error) {
    const knownCodes = [
      "PREDICTIONS_LOCKED",
      "NOT_PREDICTION_OWNER",
      "PREDICTION_NOT_FOUND",
      "COMPETITION_NOT_FOUND",
    ];
    if (knownCodes.includes(e.message)) {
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
      return { error: "INVALID_INPUT", cupPredictionId: null };
    }

    const { leagueId, competitionId } = parsed.data;

    const membership = await prisma.leagueMembership.findUnique({
      where: { userId_leagueId: { userId: user.id, leagueId } },
    });

    if (!membership) {
      return { error: "NOT_A_MEMBER", cupPredictionId: null };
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

    revalidatePath("/poll", "layout");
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
      return { error: "PREDICTION_NOT_FOUND", data: null };
    }

    if (cupPrediction.membership.userId !== user.id) {
      return { error: "NOT_PREDICTION_OWNER", data: null };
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
            predictedHomeTeam: { select: { id: true, name: true, code: true } },
            predictedAwayTeam: { select: { id: true, name: true, code: true } },
            predictedAdvancingTeam: { select: { id: true, name: true, code: true } },
          },
          orderBy: { match: { matchNumber: "asc" } },
        },
      },
    });

    if (!cupPrediction) {
      return { error: "PREDICTION_NOT_FOUND", data: null };
    }

    const isOwner = cupPrediction.membership.userId === user.id;

    if (!isCompetitionLocked(cupPrediction.competition) && !isOwner) {
      return { error: "PREDICTIONS_NOT_LOCKED_YET", data: null };
    }

    const predictionLeagueId = cupPrediction.membership.leagueId;
    if (leagueId && leagueId !== predictionLeagueId) {
      return { error: "PREDICTION_WRONG_LEAGUE", data: null };
    }

    if (!isCompetitionLocked(cupPrediction.competition)) {
      const viewerMembership = await prisma.leagueMembership.findUnique({
        where: { userId_leagueId: { userId: user.id, leagueId: predictionLeagueId } },
      });

      if (!viewerMembership) {
        return { error: "MUST_BE_MEMBER", data: null };
      }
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
      return { error: "INVALID_INPUT", cupPredictionId: null };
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
      return { error: "NOT_A_MEMBER", cupPredictionId: null };
    }

    // Allow the submit when the competition is open, OR when the knockout-only
    // re-entry window is open. In the latter case `knockoutReentryOnly` is true
    // and we persist ONLY knockout-stage data (group + group-position picks
    // stay frozen — they were scored during the group stage).
    const { knockoutReentryOnly } = await assertEditableAndGetMode(competitionId);

    // In re-entry mode, restrict match predictions to the EDITABLE knockout
    // rounds (Round of 32 onward). Only the group stage is frozen, so a
    // tampered payload cannot edit group matches. The Round of 32 is editable
    // because its opponents were corrected by the FIFA Annex C fix.
    let knockoutMatchIdSet: Set<string> | null = null;
    if (knockoutReentryOnly) {
      const knockoutMatches = await prisma.match.findMany({
        where: { competitionId, stage: { not: "GROUP" } },
        select: { id: true },
      });
      knockoutMatchIdSet = new Set(knockoutMatches.map((m) => m.id));
    }


    const effectiveMatchPredictions = knockoutReentryOnly
      ? matchPredictions.filter((p) => knockoutMatchIdSet!.has(p.matchId))
      : matchPredictions;

    const cupPredictionId = await prisma.$transaction(async (tx) => {
      const cupPrediction = await tx.cupPrediction.upsert({
        where: { membershipId_competitionId: { membershipId: membership.id, competitionId } },
        update: {},
        create: { membershipId: membership.id, competitionId },
      });

      const cpId = cupPrediction.id;

      for (const p of effectiveMatchPredictions) {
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

      // Group-position predictions are frozen during knockout re-entry.
      if (!knockoutReentryOnly) {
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
      }

      // Advancement predictions are knockout-related and replaced on submit.
      // During knockout re-entry the ROUND_OF_32 advancement is group-derived
      // and frozen, so we scope the delete + recreate to the editable knockout
      // stages (Round of 16 onward) and never touch the preserved R32 rows —
      // even if the client payload still contains them.
      const editableAdvancementStages: MatchStage[] = [
        "ROUND_OF_16",
        "QUARTER_FINAL",
        "SEMI_FINAL",
        "FINAL",
      ];
      const editableAdvancementStageSet = new Set<string>(editableAdvancementStages);

      await tx.advancementPrediction.deleteMany({
        where: {
          cupPredictionId: cpId,
          ...(knockoutReentryOnly ? { stage: { in: editableAdvancementStages } } : {}),
        },
      });

      const effectiveAdvancementPredictions = knockoutReentryOnly
        ? advancementPredictions.filter((p) => editableAdvancementStageSet.has(p.stage))
        : advancementPredictions;

      if (effectiveAdvancementPredictions.length > 0) {
        await tx.advancementPrediction.createMany({
          data: effectiveAdvancementPredictions.map((p) => ({
            cupPredictionId: cpId,
            stage: p.stage as MatchStage,
            teamId: p.teamId,
          })),
        });
      }

      for (const p of tournamentPredictions) {
        // In re-entry mode, CHAMPION/RUNNER_UP/THIRD_PLACE are re-derived from the
        // re-entered bracket and may change. GOLDEN_BOOT / GOLDEN_BALL are FROZEN
        // (group games already played could shift the stats), so skip them.
        if (knockoutReentryOnly && (p.type === "GOLDEN_BOOT" || p.type === "GOLDEN_BALL")) {
          continue;
        }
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

    revalidatePath("/poll", "layout");
    return { error: null, cupPredictionId };
  } catch (e) {
    return { error: handlePredictionError(e), cupPredictionId: null };
  }
}

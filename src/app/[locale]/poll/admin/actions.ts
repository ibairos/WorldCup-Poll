"use server";

import { prisma } from "@/lib/prisma";
import { requireAdmin, requireLeagueAdmin } from "@/lib/auth-utils";
import { handleActionError } from "@/lib/action-utils";
import {
  enterMatchResultSchema,
  lockPredictionsSchema,
  knockoutReentrySchema,
  assignKnockoutTeamSchema,
  setTournamentResultSchema,
  enterGoalSchema,
  deleteGoalSchema,
  deleteLeagueSchema,
  kickMemberSchema,
  promoteMemberSchema,
} from "@/lib/validation/admin";
import { revalidatePath } from "next/cache";
import { loadScoringRules, recalculateCupPredictionTotals, scoreAllForCompetition, scoreTournamentPredictions } from "@/lib/scoring";
import { loadFootballDataConfig } from "@/lib/football-data/config";
import { FootballDataClient } from "@/lib/football-data/client";
import { syncSquads, type SquadSyncResult } from "@/lib/sync/sync-squads";
import { applyKnockoutHydration } from "@/lib/knockout-hydration";

export async function enterMatchResultAction(data: {
  matchId: string;
  homeScore: number;
  awayScore: number;
  homePenaltyScore?: number;
  awayPenaltyScore?: number;
  advancingTeamId?: string;
}): Promise<{ error: string | null }> {
  try {
    await requireAdmin();

    const parsed = enterMatchResultSchema.safeParse(data);
    if (!parsed.success) {
      return { error: "INVALID_INPUT" };
    }

    const { matchId, homeScore, awayScore, homePenaltyScore, awayPenaltyScore, advancingTeamId } = parsed.data;

    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) {
      return { error: "MATCH_NOT_FOUND" };
    }

    if (match.stage !== "GROUP") {
      if (!match.homeTeamId || !match.awayTeamId) {
        return { error: "TEAMS_NOT_ASSIGNED" };
      }
      if (homeScore === awayScore && !advancingTeamId) {
        return { error: "ADVANCING_TEAM_REQUIRED" };
      }
    }

    const resolvedAdvancingTeamId = match.stage !== "GROUP" && homeScore === awayScore
      ? (advancingTeamId ?? null)
      : null;

    const updatedMatch = await prisma.match.update({
      where: { id: matchId },
      data: {
        homeScore,
        awayScore,
        homePenaltyScore: homePenaltyScore ?? null,
        awayPenaltyScore: awayPenaltyScore ?? null,
        advancingTeamId: resolvedAdvancingTeamId,
      },
    });

    await applyKnockoutHydration(updatedMatch.competitionId);

    await scoreAllForCompetition(updatedMatch.competitionId);

    revalidatePath("/poll", "layout");
    return { error: null };
  } catch (e) {
    return { error: handleActionError(e) };
  }
}

export async function lockPredictionsAction(data: {
  competitionId: string;
}): Promise<{ error: string | null }> {
  try {
    await requireAdmin();

    const parsed = lockPredictionsSchema.safeParse(data);
    if (!parsed.success) {
      return { error: "INVALID_INPUT" };
    }

    const { competitionId } = parsed.data;

    const competition = await prisma.competition.findUnique({ where: { id: competitionId } });
    if (!competition) {
      return { error: "COMPETITION_NOT_FOUND" };
    }

    await prisma.competition.update({
      where: { id: competitionId },
      data: { predictionsLockedAt: new Date() },
    });

    revalidatePath("/poll", "layout");
    return { error: null };
  } catch (e) {
    return { error: handleActionError(e) };
  }
}

export async function unlockPredictionsAction(data: {
  competitionId: string;
}): Promise<{ error: string | null }> {
  try {
    await requireAdmin();

    const parsed = lockPredictionsSchema.safeParse(data);
    if (!parsed.success) {
      return { error: "INVALID_INPUT" };
    }

    const { competitionId } = parsed.data;

    const competition = await prisma.competition.findUnique({ where: { id: competitionId } });
    if (!competition) {
      return { error: "COMPETITION_NOT_FOUND" };
    }

    await prisma.competition.update({
      where: { id: competitionId },
      data: { predictionsLockedAt: null },
    });

    revalidatePath("/poll", "layout");
    return { error: null };
  } catch (e) {
    return { error: handleActionError(e) };
  }
}

/**
 * Open the knockout-only re-entry window. While open (and the competition is
 * otherwise locked), users may re-edit their knockout-stage predictions only;
 * group-stage and group-position predictions stay frozen. Used by the 2026-06
 * bracket-wiring correction so players can re-enter the R16→Final picks that
 * had to be reset.
 */
export async function openKnockoutReentryAction(data: {
  competitionId: string;
}): Promise<{ error: string | null }> {
  try {
    await requireAdmin();

    const parsed = knockoutReentrySchema.safeParse(data);
    if (!parsed.success) {
      return { error: "INVALID_INPUT" };
    }

    const { competitionId } = parsed.data;

    const competition = await prisma.competition.findUnique({ where: { id: competitionId } });
    if (!competition) {
      return { error: "COMPETITION_NOT_FOUND" };
    }

    await prisma.competition.update({
      where: { id: competitionId },
      data: { knockoutReentryOpenAt: new Date() },
    });

    revalidatePath("/poll", "layout");
    return { error: null };
  } catch (e) {
    return { error: handleActionError(e) };
  }
}

/**
 * Close the knockout-only re-entry window.
 */
export async function closeKnockoutReentryAction(data: {
  competitionId: string;
}): Promise<{ error: string | null }> {
  try {
    await requireAdmin();

    const parsed = knockoutReentrySchema.safeParse(data);
    if (!parsed.success) {
      return { error: "INVALID_INPUT" };
    }

    const { competitionId } = parsed.data;

    const competition = await prisma.competition.findUnique({ where: { id: competitionId } });
    if (!competition) {
      return { error: "COMPETITION_NOT_FOUND" };
    }

    await prisma.competition.update({
      where: { id: competitionId },
      data: { knockoutReentryOpenAt: null },
    });

    revalidatePath("/poll", "layout");
    return { error: null };
  } catch (e) {
    return { error: handleActionError(e) };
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
      return { error: "INVALID_INPUT" };
    }

    const { matchId, homeTeamId, awayTeamId } = parsed.data;

    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) {
      return { error: "MATCH_NOT_FOUND" };
    }

    if (match.stage === "GROUP") {
      return { error: "CANNOT_ASSIGN_GROUP_TEAMS" };
    }

    const updateData: { homeTeamId?: string; awayTeamId?: string } = {};
    if (homeTeamId) updateData.homeTeamId = homeTeamId;
    if (awayTeamId) updateData.awayTeamId = awayTeamId;

    if (Object.keys(updateData).length === 0) {
      return { error: "TEAM_REQUIRED" };
    }

    await prisma.match.update({
      where: { id: matchId },
      data: updateData,
    });

    revalidatePath("/poll", "layout");
    return { error: null };
  } catch (e) {
    return { error: handleActionError(e) };
  }
}

export async function setTournamentResultAction(data: {
  competitionId: string;
  type: "CHAMPION" | "RUNNER_UP" | "THIRD_PLACE" | "GOLDEN_BOOT" | "GOLDEN_BALL";
  teamId?: string;
  playerId?: string;
}): Promise<{ error: string | null }> {
  try {
    await requireAdmin();

    const parsed = setTournamentResultSchema.safeParse(data);
    if (!parsed.success) {
      return { error: "INVALID_INPUT" };
    }

    const { competitionId, type, teamId, playerId } = parsed.data;

    const competition = await prisma.competition.findUnique({ where: { id: competitionId } });
    if (!competition) {
      return { error: "COMPETITION_NOT_FOUND" };
    }

    const isTeamType = type === "CHAMPION" || type === "RUNNER_UP" || type === "THIRD_PLACE";
    if (isTeamType && !teamId) {
      return { error: "CHAMPION_REQUIRES_TEAM" };
    }
    if ((type === "GOLDEN_BOOT" || type === "GOLDEN_BALL") && !playerId) {
      return { error: "REQUIRES_PLAYER" };
    }

    await prisma.tournamentResult.upsert({
      where: { competitionId_type: { competitionId, type } },
      update: { teamId: teamId ?? null, playerId: playerId ?? null },
      create: { competitionId, type, teamId: teamId ?? null, playerId: playerId ?? null },
    });

    const rules = await loadScoringRules(competitionId);
    await scoreTournamentPredictions(competitionId, rules);
    await recalculateCupPredictionTotals(competitionId);

    revalidatePath("/poll", "layout");
    return { error: null };
  } catch (e) {
    return { error: handleActionError(e) };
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
      return { error: "COMPETITION_NOT_FOUND", result: null };
    }

    await applyKnockoutHydration(data.competitionId);

    const result = await scoreAllForCompetition(data.competitionId);

    revalidatePath("/poll", "layout");
    return { error: null, result };
  } catch (e) {
    return { error: handleActionError(e), result: null };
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
      return { error: "INVALID_INPUT" };
    }

    const { matchId, playerId, minute, type } = parsed.data;

    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) {
      return { error: "MATCH_NOT_FOUND" };
    }

    const player = await prisma.player.findUnique({ where: { id: playerId } });
    if (!player) {
      return { error: "PLAYER_NOT_FOUND" };
    }

    await prisma.goal.create({
      data: { matchId, playerId, minute, type },
    });

    revalidatePath("/poll", "layout");
    return { error: null };
  } catch (e) {
    return { error: handleActionError(e) };
  }
}

export async function deleteGoalAction(data: {
  goalId: string;
}): Promise<{ error: string | null }> {
  try {
    await requireAdmin();

    const parsed = deleteGoalSchema.safeParse(data);
    if (!parsed.success) {
      return { error: "INVALID_INPUT" };
    }

    const goal = await prisma.goal.findUnique({ where: { id: data.goalId } });
    if (!goal) {
      return { error: "GOAL_NOT_FOUND" };
    }

    await prisma.goal.delete({ where: { id: data.goalId } });

    revalidatePath("/poll", "layout");
    return { error: null };
  } catch (e) {
    return { error: handleActionError(e) };
  }
}

export async function deleteLeagueAction(data: {
  leagueId: string;
}): Promise<{ error: string | null }> {
  try {
    const user = await requireLeagueAdmin(data.leagueId);

    const parsed = deleteLeagueSchema.safeParse(data);
    if (!parsed.success) {
      return { error: "INVALID_INPUT" };
    }

    const league = await prisma.league.findUnique({ where: { id: data.leagueId } });
    if (!league) {
      return { error: "LEAGUE_NOT_FOUND" };
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { role: true },
    });
    const isSiteAdmin = dbUser?.role === "ADMIN";

    if (!isSiteAdmin) {
      const memberCount = await prisma.leagueMembership.count({
        where: { leagueId: data.leagueId },
      });

      if (memberCount > 1) {
        return { error: "LEAGUE_HAS_MEMBERS" };
      }
    }

    await prisma.league.delete({ where: { id: data.leagueId } });

    revalidatePath("/poll", "layout");
    return { error: null };
  } catch (e) {
    return { error: handleActionError(e) };
  }
}

export async function kickMemberAction(data: {
  membershipId: string;
}): Promise<{ error: string | null }> {
  try {
    const parsed = kickMemberSchema.safeParse(data);
    if (!parsed.success) {
      return { error: "INVALID_INPUT" };
    }

    const membership = await prisma.leagueMembership.findUnique({
      where: { id: data.membershipId },
    });

    if (!membership) {
      return { error: "MEMBER_NOT_FOUND" };
    }

    await requireLeagueAdmin(membership.leagueId);

    if (membership.role === "ADMIN") {
      return { error: "CANNOT_KICK_ADMIN" };
    }

    await prisma.leagueMembership.delete({
      where: { id: data.membershipId },
    });

    revalidatePath("/poll", "layout");
    return { error: null };
  } catch (e) {
    return { error: handleActionError(e) };
  }
}

export async function promoteMemberAction(data: {
  membershipId: string;
}): Promise<{ error: string | null }> {
  try {
    const parsed = promoteMemberSchema.safeParse(data);
    if (!parsed.success) {
      return { error: "INVALID_INPUT" };
    }

    const membership = await prisma.leagueMembership.findUnique({
      where: { id: data.membershipId },
    });

    if (!membership) {
      return { error: "MEMBER_NOT_FOUND" };
    }

    await requireLeagueAdmin(membership.leagueId);

    if (membership.role === "ADMIN") {
      return { error: "ALREADY_ADMIN" };
    }

    await prisma.leagueMembership.update({
      where: { id: data.membershipId },
      data: { role: "ADMIN" },
    });

    revalidatePath("/poll", "layout");
    return { error: null };
  } catch (e) {
    return { error: handleActionError(e) };
  }
}

export async function getLeagueMembersAction(leagueId: string) {
  await requireLeagueAdmin(leagueId);

  const members = await prisma.leagueMembership.findMany({
    where: { leagueId },
    select: {
      id: true,
      displayName: true,
      role: true,
      user: { select: { email: true } },
    },
    orderBy: { joinedAt: "asc" },
  });

  return members;
}

// ─── Squads Sync (football-data.org) ────────────────────

export interface SyncSquadsActionResult {
  error: string | null;
  result: SquadSyncResult | null;
}

export async function syncSquadsAction(options: {
  dryRun?: boolean;
  teamCode?: string;
} = {}): Promise<SyncSquadsActionResult> {
  try {
    await requireAdmin();

    let config;
    try {
      config = loadFootballDataConfig();
    } catch (e) {
      console.error("[syncSquadsAction] Football-data config missing:", e);
      return { error: "FOOTBALL_DATA_NOT_CONFIGURED", result: null };
    }

    const client = new FootballDataClient(config);
    const result = await syncSquads(client, prisma, {
      dryRun: options.dryRun ?? false,
      teamCode: options.teamCode,
    });

    if (!options.dryRun) {
      revalidatePath("/poll", "layout");
    }

    return { error: null, result };
  } catch (e) {
    return { error: handleActionError(e), result: null };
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

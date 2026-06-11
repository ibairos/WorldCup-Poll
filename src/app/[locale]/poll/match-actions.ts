"use server";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

function getMadridDayBounds(): { startOfDay: Date; endOfDay: Date } {
  const now = new Date();
  const madridDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

  const madridOffset = -new Date(
    new Date(`${madridDate}T12:00:00Z`).toLocaleString("en-US", { timeZone: "Europe/Madrid" })
  ).getTimezoneOffset();
  const offsetMs = madridOffset * 60 * 1000;
  const utcStart = new Date(`${madridDate}T00:00:00Z`);
  utcStart.setTime(utcStart.getTime() - offsetMs);
  const utcEnd = new Date(utcStart.getTime() + 24 * 60 * 60 * 1000);

  return { startOfDay: utcStart, endOfDay: utcEnd };
}

export async function getMatchesAction(competitionId?: string | null) {
  await requireAuth();

  if (!competitionId) return [];

  const matches = await prisma.match.findMany({
    where: { competitionId },
    include: {
      homeTeam: { select: { id: true, name: true, code: true, group: true } },
      awayTeam: { select: { id: true, name: true, code: true, group: true } },
    },
    orderBy: { matchNumber: "asc" },
  });

  return matches;
}

export async function getTodayMatchesAction(competitionId?: string | null) {
  await requireAuth();

  if (!competitionId) return [];

  const { startOfDay, endOfDay } = getMadridDayBounds();

  const matches = await prisma.match.findMany({
    where: {
      competitionId,
      datetime: {
        gte: startOfDay,
        lt: endOfDay,
      },
    },
    include: {
      homeTeam: { select: { id: true, name: true, code: true } },
      awayTeam: { select: { id: true, name: true, code: true } },
    },
    orderBy: [{ datetime: "asc" }, { matchNumber: "asc" }],
  });

  return matches;
}


import { cache } from "react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const getSession = cache(async () => {
  return await auth();
});

export async function getUserRoleAction(): Promise<{ isAdmin: boolean }> {
  const session = await getSession();
  if (!session?.user?.id) return { isAdmin: false };

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: true },
  });

  return { isAdmin: dbUser?.role === "ADMIN" };
}

export async function requireAuth() {
  const session = await getSession();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }
  return session.user as { id: string; name?: string | null; email?: string | null; image?: string | null };
}

export async function requireAdmin() {
  const user = await requireAuth();
  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { role: true },
  });
  if (dbUser?.role !== "ADMIN") {
    throw new Error("Forbidden");
  }
  return user;
}

export async function requireLeagueAdmin(leagueId: string) {
  const user = await requireAuth();

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { role: true },
  });

  if (dbUser?.role === "ADMIN") {
    return user;
  }

  const membership = await prisma.leagueMembership.findUnique({
    where: { userId_leagueId: { userId: user.id, leagueId } },
    select: { role: true },
  });

  if (membership?.role !== "ADMIN") {
    throw new Error("Forbidden");
  }

  return user;
}

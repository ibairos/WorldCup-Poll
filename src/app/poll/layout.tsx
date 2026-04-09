import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { PollNav } from "@/components/poll-nav";
import { PollHeader } from "@/components/poll-header";

export default async function PollLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: true },
  });

  const isAdmin = dbUser?.role === "ADMIN";

  return (
    <div className="min-h-screen bg-background">
      <PollNav isAdmin={isAdmin} />
      <div className="md:pl-56">
        <PollHeader />
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}

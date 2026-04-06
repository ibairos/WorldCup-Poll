import Link from "next/link";
import { auth } from "@/auth";
import UserNav from "@/components/user-nav";

export const dynamic = "force-dynamic";

export default async function PollPage() {
  const session = await auth();
  if (!session?.user) {
    return (
      <div className="min-h-screen bg-zinc-50">
        <main className="mx-auto flex max-w-4xl flex-col gap-4 px-6 py-10">
          <h1 className="text-2xl font-semibold text-zinc-900">Poll Dashboard</h1>
          <p className="text-sm text-zinc-500">
            You need to sign in to access this page.
          </p>
          <Link
            className="text-sm font-semibold text-zinc-900"
            href="/login"
          >
            Go to login
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <UserNav />
      <main className="mx-auto flex max-w-4xl flex-col gap-4 px-6 py-10">
        <h1 className="text-2xl font-semibold text-zinc-900">Poll Dashboard</h1>
        <p className="text-sm text-zinc-500">
          Protected area. Add your poll pages here.
        </p>
      </main>
    </div>
  );
}

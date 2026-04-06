import Image from "next/image";
import { auth, signOut } from "@/auth";

export default async function UserNav() {
  const session = await auth();
  const user = session?.user;

  if (!user) {
    return null;
  }

  const displayName = user.name ?? user.email ?? "User";
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .map((part: string) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-4">
      <div>
        <p className="text-sm text-zinc-500">Signed in as</p>
        <p className="text-sm font-semibold text-zinc-900">{displayName}</p>
      </div>
      <div className="flex items-center gap-3">
        {user.image ? (
          <Image
            src={user.image}
            alt={displayName}
            width={40}
            height={40}
            className="h-10 w-10 rounded-full object-cover"
          />
        ) : (
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-900 text-sm font-semibold text-white">
            {initials}
          </div>
        )}
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/login" });
          }}
        >
          <button
            type="submit"
            className="rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
          >
            Sign Out
          </button>
        </form>
      </div>
    </header>
  );
}

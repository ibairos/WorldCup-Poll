import Link from "next/link";
import { Trophy } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { auth } from "@/auth";

export default async function Home() {
  const session = await auth();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6">
      <div className="flex max-w-md flex-col items-center gap-6 text-center">
        <div className="flex items-center gap-3">
          <Trophy className="size-10 text-primary" />
          <h1 className="text-4xl font-bold tracking-tight">WC 2026 Poll</h1>
        </div>
        <p className="text-lg text-muted-foreground">
          Predict all 104 matches of the 2026 FIFA World Cup and compete with
          your friends to see who knows football best.
        </p>
        <div className="flex gap-3">
          <Link
            href={session ? "/poll" : "/login"}
            className={cn(buttonVariants({ size: "lg" }))}
          >
            {session ? "Enter Poll" : "Get Started"}
          </Link>
          {!session && (
            <Link
              href="/signup"
              className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
            >
              Sign Up
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

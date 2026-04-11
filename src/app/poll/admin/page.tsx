import Link from "next/link";
import { ClipboardList, Users, Lock, Goal, Trophy } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function AdminPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Admin</h1>
        <p className="text-muted-foreground">
          Manage competitions, leagues, and match results.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="size-4" />
              Match Results
            </CardTitle>
            <CardDescription>
              Enter scores for completed matches. Auto-triggers scoring.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/poll/admin/results"
              className={cn(buttonVariants({ size: "sm" }), "w-full")}
            >
              Enter Results
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="size-4" />
              Leagues
            </CardTitle>
            <CardDescription>
              Create new leagues for users to join.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/poll/admin/leagues"
              className={cn(buttonVariants({ size: "sm" }), "w-full")}
            >
              Manage Leagues
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lock className="size-4" />
              Competition
            </CardTitle>
            <CardDescription>
              Lock or unlock predictions for the competition.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/poll/admin/competition"
              className={cn(buttonVariants({ size: "sm" }), "w-full")}
            >
              Manage Competition
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Goal className="size-4" />
              Goals
            </CardTitle>
            <CardDescription>
              Record goal scorers for completed matches. Used for Golden Boot scoring.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/poll/admin/goals"
              className={cn(buttonVariants({ size: "sm" }), "w-full")}
            >
              Manage Goals
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Trophy className="size-4" />
              Tournament Results
            </CardTitle>
            <CardDescription>
              Set the Champion, Golden Boot, and Golden Ball winners.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/poll/admin/tournament"
              className={cn(buttonVariants({ size: "sm" }), "w-full")}
            >
              Set Results
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

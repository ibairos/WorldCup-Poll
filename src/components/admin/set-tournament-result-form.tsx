"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { setTournamentResultAction } from "@/app/poll/admin/actions";

interface Team {
  id: string;
  name: string;
  code: string;
  group: string;
}

interface Player {
  id: string;
  name: string;
  position: string;
  number: number;
  teamId: string;
  team: { name: string; code: string };
}

interface ExistingResult {
  id: string;
  type: "CHAMPION" | "GOLDEN_BOOT" | "GOLDEN_BALL";
  team: { id: string; name: string; code: string } | null;
  player: { id: string; name: string } | null;
}

interface SetTournamentResultFormProps {
  competitionId: string;
  teams: Team[];
  players: Player[];
  existingResults: ExistingResult[];
}

function ResultSection({
  title,
  description,
  type,
  competitionId,
  teams,
  players,
  existingResult,
}: {
  title: string;
  description: string;
  type: "CHAMPION" | "GOLDEN_BOOT" | "GOLDEN_BALL";
  competitionId: string;
  teams: Team[];
  players: Player[];
  existingResult?: ExistingResult;
}) {
  const router = useRouter();
  const isTeamType = type === "CHAMPION";
  const [selectedId, setSelectedId] = useState(
    isTeamType ? (existingResult?.team?.id ?? "") : (existingResult?.player?.id ?? "")
  );
  const [isPending, startTransition] = useTransition();

  const currentLabel = isTeamType
    ? existingResult?.team?.name
    : existingResult?.player?.name;

  function handleSubmit() {
    if (!selectedId) return;

    startTransition(async () => {
      const result = await setTournamentResultAction({
        competitionId,
        type,
        teamId: isTeamType ? selectedId : undefined,
        playerId: !isTeamType ? selectedId : undefined,
      });

      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success(`${title} updated successfully.`);
        router.refresh();
      }
    });
  }

  const groupedTeams = teams.reduce<Record<string, Team[]>>((acc, team) => {
    const group = team.group;
    if (!acc[group]) acc[group] = [];
    acc[group].push(team);
    return acc;
  }, {});

  const groupedPlayers = players.reduce<Record<string, Player[]>>((acc, player) => {
    const teamName = player.team.name;
    if (!acc[teamName]) acc[teamName] = [];
    acc[teamName].push(player);
    return acc;
  }, {});

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          {title}
          {currentLabel && (
            <span className="flex items-center gap-1 text-sm font-normal text-green-600 dark:text-green-400">
              <Check className="size-3.5" />
              {currentLabel}
            </span>
          )}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor={`select-${type}`}>
              {isTeamType ? "Select Team" : "Select Player"}
            </Label>
            {isTeamType ? (
              <NativeSelect
                id={`select-${type}`}
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                <option value="">Choose a team...</option>
                {Object.entries(groupedTeams)
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([group, groupTeams]) => (
                    <optgroup key={group} label={`Group ${group}`}>
                      {groupTeams.map((team) => (
                        <option key={team.id} value={team.id}>
                          {team.name} ({team.code})
                        </option>
                      ))}
                    </optgroup>
                  ))}
              </NativeSelect>
            ) : (
              <NativeSelect
                id={`select-${type}`}
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                <option value="">Choose a player...</option>
                {Object.entries(groupedPlayers)
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([teamName, teamPlayers]) => (
                    <optgroup key={teamName} label={teamName}>
                      {teamPlayers.map((player) => (
                        <option key={player.id} value={player.id}>
                          {player.name} (#{player.number})
                        </option>
                      ))}
                    </optgroup>
                  ))}
              </NativeSelect>
            )}
          </div>
          <Button
            onClick={handleSubmit}
            disabled={isPending || !selectedId}
            size="sm"
          >
            {isPending ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Saving…
              </>
            ) : (
              "Set Result"
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function SetTournamentResultForm({
  competitionId,
  teams,
  players,
  existingResults,
}: SetTournamentResultFormProps) {
  const champion = existingResults.find((r) => r.type === "CHAMPION");
  const goldenBoot = existingResults.find((r) => r.type === "GOLDEN_BOOT");
  const goldenBall = existingResults.find((r) => r.type === "GOLDEN_BALL");

  return (
    <div className="flex flex-col gap-4">
      <ResultSection
        title="Champion"
        description="Select the team that won the tournament."
        type="CHAMPION"
        competitionId={competitionId}
        teams={teams}
        players={players}
        existingResult={champion}
      />
      <ResultSection
        title="Golden Boot"
        description="Select the player who scored the most goals."
        type="GOLDEN_BOOT"
        competitionId={competitionId}
        teams={teams}
        players={players}
        existingResult={goldenBoot}
      />
      <ResultSection
        title="Golden Ball"
        description="Select the best player of the tournament."
        type="GOLDEN_BALL"
        competitionId={competitionId}
        teams={teams}
        players={players}
        existingResult={goldenBall}
      />
    </div>
  );
}

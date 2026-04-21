"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Loader2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { setTournamentResultAction } from "@/app/[locale]/poll/admin/actions";
import { teamDisplayName } from "@/lib/team-display";

interface Team { id: string; name: string; code: string; group: string; }
interface Player { id: string; name: string; position: string; number: number; teamId: string; team: { name: string; code: string }; }
type TournamentType = "CHAMPION" | "RUNNER_UP" | "THIRD_PLACE" | "GOLDEN_BOOT" | "GOLDEN_BALL";
interface ExistingResult { id: string; type: TournamentType; team: { id: string; name: string; code: string } | null; player: { id: string; name: string } | null; }

interface SetTournamentResultFormProps {
  competitionId: string; teams: Team[]; players: Player[]; existingResults: ExistingResult[];
}

function ResultSection({
  titleKey, descriptionKey, type, competitionId, teams, players, existingResult,
}: {
  titleKey: string; descriptionKey: string; type: TournamentType;
  competitionId: string; teams: Team[]; players: Player[]; existingResult?: ExistingResult;
}) {
  const router = useRouter();
  const isTeamType = type === "CHAMPION" || type === "RUNNER_UP" || type === "THIRD_PLACE";
  const [selectedId, setSelectedId] = useState(isTeamType ? (existingResult?.team?.id ?? "") : (existingResult?.player?.id ?? ""));
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("admin");
  const te = useTranslations("errors");
  const tTeams = useTranslations("teams");

  const currentLabel = isTeamType
    ? (existingResult?.team ? teamDisplayName(tTeams(existingResult.team.code), existingResult.team.code) : undefined)
    : existingResult?.player?.name;

  function handleSubmit() {
    if (!selectedId) return;
    startTransition(async () => {
      const result = await setTournamentResultAction({
        competitionId, type,
        teamId: isTeamType ? selectedId : undefined,
        playerId: !isTeamType ? selectedId : undefined,
      });
      if (result.error) { toast.error(te(result.error)); }
      else { toast.success(t("resultUpdated", { title: t(titleKey) })); router.refresh(); }
    });
  }

  const groupedTeams = teams.reduce<Record<string, Team[]>>((acc, team) => {
    if (!acc[team.group]) acc[team.group] = [];
    acc[team.group].push(team);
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
          {t(titleKey)}
          {currentLabel && (
            <span className="flex items-center gap-1 text-sm font-normal text-green-600 dark:text-green-400">
              <Check className="size-3.5" />{currentLabel}
            </span>
          )}
        </CardTitle>
        <CardDescription>{t(descriptionKey)}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor={`select-${type}`}>{isTeamType ? t("selectTeam") : t("player")}</Label>
            {isTeamType ? (
              <NativeSelect id={`select-${type}`} value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
                <option value="">{t("chooseTeam")}</option>
                {Object.entries(groupedTeams).sort(([a], [b]) => a.localeCompare(b)).map(([group, groupTeams]) => (
                  <optgroup key={group} label={`Group ${group}`}>
                    {groupTeams.map((team) => (<option key={team.id} value={team.id}>{teamDisplayName(tTeams(team.code), team.code)}</option>))}
                  </optgroup>
                ))}
              </NativeSelect>
            ) : (
              <NativeSelect id={`select-${type}`} value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
                <option value="">{t("choosePlayer")}</option>
                {Object.entries(groupedPlayers).sort(([a], [b]) => a.localeCompare(b)).map(([teamName, teamPlayers]) => (
                  <optgroup key={teamName} label={teamPlayers[0] ? teamDisplayName(tTeams(teamPlayers[0].team.code), teamPlayers[0].team.code) : teamName}>
                    {teamPlayers.map((player) => (<option key={player.id} value={player.id}>{player.name} (#{player.number})</option>))}
                  </optgroup>
                ))}
              </NativeSelect>
            )}
          </div>
          <Button onClick={handleSubmit} disabled={isPending || !selectedId} size="sm">
            {isPending ? (<><Loader2 className="mr-2 size-4 animate-spin" />{t("saving")}</>) : t("setResult")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function SetTournamentResultForm({ competitionId, teams, players, existingResults }: SetTournamentResultFormProps) {
  const champion = existingResults.find((r) => r.type === "CHAMPION");
  const runnerUp = existingResults.find((r) => r.type === "RUNNER_UP");
  const thirdPlace = existingResults.find((r) => r.type === "THIRD_PLACE");
  const goldenBoot = existingResults.find((r) => r.type === "GOLDEN_BOOT");
  const goldenBall = existingResults.find((r) => r.type === "GOLDEN_BALL");

  return (
    <div className="flex flex-col gap-4">
      <ResultSection titleKey="championTitle" descriptionKey="championDescription" type="CHAMPION" competitionId={competitionId} teams={teams} players={players} existingResult={champion} />
      <ResultSection titleKey="runnerUpTitle" descriptionKey="runnerUpDescription" type="RUNNER_UP" competitionId={competitionId} teams={teams} players={players} existingResult={runnerUp} />
      <ResultSection titleKey="thirdPlaceTitle" descriptionKey="thirdPlaceDescription" type="THIRD_PLACE" competitionId={competitionId} teams={teams} players={players} existingResult={thirdPlace} />
      <ResultSection titleKey="goldenBootTitle" descriptionKey="goldenBootDescription" type="GOLDEN_BOOT" competitionId={competitionId} teams={teams} players={players} existingResult={goldenBoot} />
      <ResultSection titleKey="goldenBallTitle" descriptionKey="goldenBallDescription" type="GOLDEN_BALL" competitionId={competitionId} teams={teams} players={players} existingResult={goldenBall} />
    </div>
  );
}

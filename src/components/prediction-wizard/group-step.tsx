import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { GROUPS } from "@/lib/prediction-utils";
import type { TeamGroupStats } from "@/lib/prediction-utils";
import { teamDisplayName } from "@/lib/team-display";
import { MatchScoreInput } from "./match-score-input";
import type { MatchData, MatchScoreEntry } from "./types";

const MATCHES_PER_DAY = 2;

interface GroupStepProps {
  groupIndex: number;
  groupMatches: MatchData[];
  matchScores: Record<string, MatchScoreEntry>;
  groupStandings: Map<string, TeamGroupStats[]>;
  touchedMatches: string[];
  teamName: (teamId: string | null) => string;
  updateMatchScore: (matchId: string, homeScore: number, awayScore: number) => void;
  readOnly?: boolean;
}

export function GroupStep({
  groupIndex, groupMatches, matchScores, groupStandings, touchedMatches, teamName, updateMatchScore,
  readOnly = false,
}: GroupStepProps) {
  const t = useTranslations("wizard");
  const tc = useTranslations("common");
  const tTeams = useTranslations("teams");

  const groupLetter = GROUPS[groupIndex];
  const groupMatchList = useMemo(
    () => groupMatches.filter((m) => m.group === groupLetter).sort((a, b) => a.matchNumber - b.matchNumber),
    [groupMatches, groupLetter]
  );
  const standings = groupStandings.get(groupLetter) ?? [];
  const hasTouchedGroup = groupMatchList.some((m) => touchedMatches.includes(m.id));

  const matchDays = useMemo(() => {
    const days: MatchData[][] = [];
    for (let i = 0; i < groupMatchList.length; i += MATCHES_PER_DAY) {
      days.push(groupMatchList.slice(i, i + MATCHES_PER_DAY));
    }
    return days;
  }, [groupMatchList]);

  return (
    <div className="space-y-6">
      {readOnly && (
        <div className="rounded-lg border border-muted bg-muted/40 p-3 text-xs text-muted-foreground">
          {t("groupFrozenDuringReentry")}
        </div>
      )}
      <div className="space-y-5">
        {matchDays.map((dayMatches, dayIndex) => (
          <div key={dayIndex} className="space-y-3">
            <div className="flex items-center gap-3">
              <Separator className="flex-1" />
              <span className="shrink-0 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t("matchDay", { number: dayIndex + 1 })}
              </span>
              <Separator className="flex-1" />
            </div>
            {dayMatches.map((match) => (
              <MatchScoreInput
                key={match.id}
                homeLabel={match.homeTeam ? teamDisplayName(tTeams(match.homeTeam.code), match.homeTeam.code) : tc("tbd")}
                awayLabel={match.awayTeam ? teamDisplayName(tTeams(match.awayTeam.code), match.awayTeam.code) : tc("tbd")}
                homeScore={matchScores[match.id]?.homeScore}
                awayScore={matchScores[match.id]?.awayScore}
                onChange={(h, a) => updateMatchScore(match.id, h, a)}
                disabled={readOnly}
              />
            ))}
          </div>
        ))}
      </div>

      {hasTouchedGroup && standings.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">{t("groupStandings", { letter: groupLetter })}</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8">#</TableHead>
                  <TableHead>Team</TableHead>
                  <TableHead className="w-10 text-center">{t("pts")}</TableHead>
                  <TableHead className="w-10 text-center">GD</TableHead>
                  <TableHead className="w-10 text-center">GA</TableHead>
                  <TableHead className="w-10 text-center">GF</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {standings.map((team, i) => (
                  <TableRow
                    key={team.teamId}
                    className={i < 2 ? "bg-green-50 dark:bg-green-950/20" : i === 2 ? "bg-yellow-50 dark:bg-yellow-950/20" : undefined}
                  >
                    <TableCell className="font-bold">{i + 1}</TableCell>
                    <TableCell className="font-medium">{teamName(team.teamId)}</TableCell>
                    <TableCell className="text-center">{team.points}</TableCell>
                    <TableCell className="text-center">{team.goalDifference}</TableCell>
                    <TableCell className="text-center">{team.goalsAgainst}</TableCell>
                    <TableCell className="text-center">{team.goalsScored}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="mt-2 flex gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className="inline-block size-2 rounded-full bg-green-400" />
                {t("qualifiedTop2")}
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block size-2 rounded-full bg-yellow-400" />
                {t("potentialThird")}
              </span>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

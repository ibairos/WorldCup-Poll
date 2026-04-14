import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { GROUPS } from "@/lib/prediction-utils";
import type { TeamGroupStats } from "@/lib/prediction-utils";
import { teamDisplayName } from "@/lib/team-display";
import { MatchScoreInput } from "./match-score-input";
import type { MatchData, MatchScoreEntry } from "./types";

interface GroupStepProps {
  groupIndex: number;
  groupMatches: MatchData[];
  matchScores: Record<string, MatchScoreEntry>;
  groupStandings: Map<string, TeamGroupStats[]>;
  touchedMatches: string[];
  teamName: (teamId: string | null) => string;
  updateMatchScore: (matchId: string, homeScore: number, awayScore: number) => void;
}

export function GroupStep({
  groupIndex, groupMatches, matchScores, groupStandings, touchedMatches, teamName, updateMatchScore,
}: GroupStepProps) {
  const t = useTranslations("wizard");
  const tTeams = useTranslations("teams");

  const groupLetter = GROUPS[groupIndex];
  const groupMatchList = groupMatches.filter((m) => m.group === groupLetter);
  const standings = groupStandings.get(groupLetter) ?? [];
  const hasTouchedGroup = groupMatchList.some((m) => touchedMatches.includes(m.id));

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        {groupMatchList.map((match) => (
          <MatchScoreInput
            key={match.id}
            homeLabel={match.homeTeam ? teamDisplayName(tTeams(match.homeTeam.code), match.homeTeam.code) : "TBD"}
            awayLabel={match.awayTeam ? teamDisplayName(tTeams(match.awayTeam.code), match.awayTeam.code) : "TBD"}
            homeScore={matchScores[match.id]?.homeScore}
            awayScore={matchScores[match.id]?.awayScore}
            onChange={(h, a) => updateMatchScore(match.id, h, a)}
          />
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

/**
 * Corrective remediation for the FIFA Annex C third-place slot fix.
 *
 * Background: `FIFA_2026_THIRD_PLACE_LOOKUP` was empty, so
 * `assignThirdPlaceToSlots` fell back to a backtracking algorithm that routed
 * best-third-placed teams into Round-of-32 host slots in a valid-but-not-FIFA
 * order. Because the wizard freezes the resolved participants into each
 * `MatchPrediction` (`predictedHomeTeamId` / `predictedAwayTeamId`) at submit
 * time, every already-submitted bracket may have wrong knockout matchups:
 *   - R32: the third-place ("away") side of the 8 third-place matches.
 *   - R16 → Final: downstream participants derived from those R32 results.
 *
 * Now that the lookup is populated, this module recomputes — per user — the
 * correct knockout participants from that user's OWN stored group-stage match
 * predictions, reusing the exact same pure pipeline the wizard uses
 * (`computeGroupStandingsFromScores` → `buildR32PlaceholderMapping` →
 * `resolveKnockoutTeam`).
 *
 * It is intentionally NON-DESTRUCTIVE: it only ever changes the predicted
 * TEAM IDs of knockout matches (and remaps `predictedAdvancingTeamId` so it
 * keeps pointing at the same side it pointed at before). It never touches any
 * predicted score, any group-stage prediction, group-position picks, or the
 * Golden Boot / Golden Ball picks. Scores are preserved verbatim so users
 * don't have to re-enter anything (though they may, via the re-entry window).
 *
 * The transform is pure (no Prisma / IO) so it can be unit tested; the DB
 * mutation lives in `scripts/remediate-third-place-slots.ts`.
 */

import { computeGroupStandingsFromScores, buildR32PlaceholderMapping } from "@/lib/prediction-utils";
import type { MatchScore } from "@/lib/prediction-utils";
import { resolveKnockoutTeam } from "@/lib/bracket-resolution";
import type { BracketMatchInput, ScoreEntry } from "@/lib/bracket-resolution";

/** A stored match prediction projected for remediation. */
export interface StoredMatchPrediction {
  matchId: string;
  predictedHomeScore: number;
  predictedAwayScore: number;
  predictedHomeTeamId: string | null;
  predictedAwayTeamId: string | null;
  predictedAdvancingTeamId: string | null;
}

/** The corrected team IDs for a single knockout match prediction. */
export interface KnockoutTeamCorrection {
  matchId: string;
  predictedHomeTeamId: string | null;
  predictedAwayTeamId: string | null;
  predictedAdvancingTeamId: string | null;
}

export interface RemediationInput {
  /** Every match in the competition (group + knockout), with placeholders. */
  matches: BracketMatchInput[];
  /** Maps each team id to its code (for the group-stage tiebreaker fallback). */
  teamCodeById: Map<string, string>;
  /** A single user's stored match predictions, keyed by matchId. */
  predictions: StoredMatchPrediction[];
}

/**
 * Remap a stored advancing-team id after the home/away ids of a match changed.
 *
 * The advancing team is meaningful only for drawn knockout predictions; it
 * must be one of the match's two participants. If it equalled the OLD home id
 * we point it at the NEW home id; if it equalled the OLD away id we point it
 * at the NEW away id. Anything else (null, or an id that matched neither — a
 * pre-existing inconsistency) is preserved as-is so we never invent data.
 */
function remapAdvancingTeamId(
  storedAdvancing: string | null,
  oldHome: string | null,
  oldAway: string | null,
  newHome: string | null,
  newAway: string | null
): string | null {
  if (storedAdvancing === null) return null;
  if (storedAdvancing === oldHome) return newHome;
  if (storedAdvancing === oldAway) return newAway;
  return storedAdvancing;
}

/**
 * Compute the corrected knockout team IDs for one user's bracket.
 *
 * Returns a correction for EVERY knockout match the user has a stored
 * prediction for (whether or not it changed). The caller decides which ones to
 * actually write — `diffCorrections` narrows to the ones that differ.
 *
 * Scores are never read for correctness of team identity beyond what
 * `resolveKnockoutTeam` already needs (it reads scores to decide winners on
 * the path up the bracket); they are NOT modified.
 */
export function computeKnockoutTeamCorrections(input: RemediationInput): KnockoutTeamCorrection[] {
  const { matches, teamCodeById, predictions } = input;

  const predictionByMatchId = new Map(predictions.map((p) => [p.matchId, p]));

  // Rebuild this user's group standings from their own stored group-stage
  // match predictions, exactly like the wizard does.
  const matchById = new Map(matches.map((m) => [m.id, m]));
  const groupScores: MatchScore[] = [];
  for (const p of predictions) {
    const match = matchById.get(p.matchId);
    if (!match || match.stage !== "GROUP") continue;
    if (!match.homeTeamId || !match.awayTeamId) continue;
    // Group matches carry their group via the placeholder-free schema; the
    // bracket input doesn't include `group`, so derive standings keyed by the
    // group field present on the match catalog. We read it via a cast since
    // BracketMatchInput intentionally omits `group`.
    const group = (match as BracketMatchInput & { group?: string | null }).group;
    if (!group) continue;
    groupScores.push({
      matchId: p.matchId,
      homeTeamId: match.homeTeamId,
      awayTeamId: match.awayTeamId,
      homeScore: p.predictedHomeScore,
      awayScore: p.predictedAwayScore,
      group,
    });
  }

  const standings = computeGroupStandingsFromScores(groupScores, teamCodeById);

  const r32Matches = matches.filter((m) => m.stage === "ROUND_OF_32");
  const r32PlaceholderMap = buildR32PlaceholderMapping(standings, r32Matches);

  // Build the score/advancer maps `resolveKnockoutTeam` expects, from the
  // user's stored predictions (unchanged — used only to resolve winners).
  const matchScores: Record<string, ScoreEntry> = {};
  const knockoutAdvancers: Record<string, string> = {};
  for (const p of predictions) {
    matchScores[p.matchId] = {
      homeScore: p.predictedHomeScore,
      awayScore: p.predictedAwayScore,
    };
    if (p.predictedAdvancingTeamId) {
      knockoutAdvancers[p.matchId] = p.predictedAdvancingTeamId;
    }
  }

  const corrections: KnockoutTeamCorrection[] = [];

  for (const match of matches) {
    if (match.stage === "GROUP") continue;
    const stored = predictionByMatchId.get(match.id);
    if (!stored) continue;

    const newHome = resolveKnockoutTeam(
      match,
      "home",
      matches,
      matchScores,
      knockoutAdvancers,
      r32PlaceholderMap
    );
    const newAway = resolveKnockoutTeam(
      match,
      "away",
      matches,
      matchScores,
      knockoutAdvancers,
      r32PlaceholderMap
    );

    const newAdvancing = remapAdvancingTeamId(
      stored.predictedAdvancingTeamId,
      stored.predictedHomeTeamId,
      stored.predictedAwayTeamId,
      newHome,
      newAway
    );

    corrections.push({
      matchId: match.id,
      predictedHomeTeamId: newHome,
      predictedAwayTeamId: newAway,
      predictedAdvancingTeamId: newAdvancing,
    });
  }

  return corrections;
}

/**
 * Narrow a list of corrections to only those that actually differ from the
 * stored prediction (so the caller writes the minimum set of rows).
 *
 * A correction is kept when any of the three team-id fields changed. When
 * `resolveKnockoutTeam` can't yet determine a participant it returns null; we
 * deliberately DO NOT overwrite a previously-stored non-null id with null
 * (that would erase recoverable data for a match whose upstream isn't fully
 * resolvable in isolation). Only non-null changes are applied.
 */
export function diffCorrections(
  corrections: KnockoutTeamCorrection[],
  predictions: StoredMatchPrediction[]
): KnockoutTeamCorrection[] {
  const storedById = new Map(predictions.map((p) => [p.matchId, p]));
  const out: KnockoutTeamCorrection[] = [];

  for (const c of corrections) {
    const stored = storedById.get(c.matchId);
    if (!stored) continue;

    const nextHome = c.predictedHomeTeamId ?? stored.predictedHomeTeamId;
    const nextAway = c.predictedAwayTeamId ?? stored.predictedAwayTeamId;
    // Advancing is only meaningful when both sides are known; keep the stored
    // value if the recompute couldn't resolve a side.
    const nextAdvancing =
      c.predictedHomeTeamId !== null && c.predictedAwayTeamId !== null
        ? c.predictedAdvancingTeamId
        : stored.predictedAdvancingTeamId;

    const changed =
      nextHome !== stored.predictedHomeTeamId ||
      nextAway !== stored.predictedAwayTeamId ||
      nextAdvancing !== stored.predictedAdvancingTeamId;

    if (changed) {
      out.push({
        matchId: c.matchId,
        predictedHomeTeamId: nextHome,
        predictedAwayTeamId: nextAway,
        predictedAdvancingTeamId: nextAdvancing,
      });
    }
  }

  return out;
}

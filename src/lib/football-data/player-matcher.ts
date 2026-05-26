// ─── Player Name Matching ───────────────────────────────
// Token-based fuzzy matching to find the best DB player for a goalscorer
// reported by the football provider, even when names differ in format.
//
// Strategy:
// 1. Normalize both names: lowercase, strip accents, split into tokens
// 2. Check if any significant token (length >= 3) from the provider name
//    exactly matches a token in our DB player name
// 3. Score by number of matching tokens; require at least one strong match
// 4. Pick the best match among players on the same team

interface PlayerCandidate {
  id: string;
  name: string;
  teamId: string;
}

function normalizeToken(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");
}

function tokenize(name: string): string[] {
  return name
    .split(/[\s.\-']+/)
    .map(normalizeToken)
    .filter((t) => t.length > 0);
}

function computeTokenMatchScore(providerTokens: string[], dbTokens: string[]): number {
  let score = 0;
  let hasStrongMatch = false;

  for (const providerToken of providerTokens) {
    for (const dbToken of dbTokens) {
      if (providerToken.length < 2 || dbToken.length < 2) continue;

      // Exact token match
      if (providerToken === dbToken) {
        score += providerToken.length >= 3 ? 2 : 1;
        if (providerToken.length >= 3) hasStrongMatch = true;
        break;
      }

      // One token contains the other (handles partial / surname-only matches)
      if (providerToken.length >= 3 && dbToken.length >= 3) {
        if (providerToken.includes(dbToken) || dbToken.includes(providerToken)) {
          score += 1.5;
          hasStrongMatch = true;
          break;
        }
      }
    }
  }

  return hasStrongMatch ? score : 0;
}

export interface MatchResult {
  player: PlayerCandidate;
  score: number;
}

export function findBestPlayerMatch(
  providerPlayerName: string,
  teamPlayers: PlayerCandidate[]
): MatchResult | null {
  if (!providerPlayerName || teamPlayers.length === 0) return null;

  const providerTokens = tokenize(providerPlayerName);
  if (providerTokens.length === 0) return null;

  let bestMatch: MatchResult | null = null;

  for (const candidate of teamPlayers) {
    const dbTokens = tokenize(candidate.name);
    const score = computeTokenMatchScore(providerTokens, dbTokens);

    if (score > 0 && (!bestMatch || score > bestMatch.score)) {
      bestMatch = { player: candidate, score };
    }
  }

  return bestMatch;
}

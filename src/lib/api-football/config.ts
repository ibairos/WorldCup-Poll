// ─── API-Football Configuration ─────────────────────────
// Reads credentials from environment variables.
// Fails clearly if required config is missing.

export interface ApiFootballConfig {
  apiKey: string;
  baseUrl: string;
  league: number;
  season: number;
}

export function loadApiFootballConfig(): ApiFootballConfig {
  const apiKey = process.env.API_FOOTBALL_KEY;
  if (!apiKey) {
    throw new Error(
      "Missing API_FOOTBALL_KEY environment variable. " +
      "Set it to your API-Football API key."
    );
  }

  const baseUrl = process.env.API_FOOTBALL_BASE_URL || "https://v3.football.api-sports.io";

  return {
    apiKey,
    baseUrl,
    // World Cup 2026 identifiers per API-Football docs
    league: 1,
    season: 2026,
  };
}

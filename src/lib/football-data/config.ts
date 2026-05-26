// ─── football-data.org Configuration ────────────────────
// Reads credentials from environment variables.
// Fails clearly if required config is missing.

export interface FootballDataConfig {
  apiKey: string;
  baseUrl: string;
  competitionCode: string;
  season: number;
}

export function loadFootballDataConfig(): FootballDataConfig {
  const apiKey = process.env.FOOTBALL_DATA_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Missing FOOTBALL_DATA_API_KEY environment variable. " +
      "Sign up at https://www.football-data.org/ and set the API key."
    );
  }

  const baseUrl = process.env.FOOTBALL_DATA_BASE_URL || "https://api.football-data.org";

  return {
    apiKey,
    baseUrl,
    // football-data.org code "WC" identifies the FIFA World Cup
    competitionCode: "WC",
    // Filtering by season: World Cup 2026 is "2026" in their system
    season: 2026,
  };
}

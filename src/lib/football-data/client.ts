// ─── football-data.org HTTP Client ──────────────────────
// Handles requests, retries, rate-limit awareness, and error logging.
// Free tier: 10 requests/minute. We back off and retry on 429.

import type { FootballDataConfig } from "./config";
import type {
  FdMatchesResponse,
  FdMatchDetail,
  FdCompetitionTeamsResponse,
  FdTeamWithSquad,
} from "./types";

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 2000;

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry<T>(
  url: string,
  headers: Record<string, string>,
  retries = MAX_RETRIES
): Promise<T> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(15_000) });

      if (response.status === 429) {
        const retryAfter = parseInt(response.headers.get("retry-after") || "60", 10);
        console.warn(`⏳ Rate limited. Waiting ${retryAfter}s before retry...`);
        await sleep(retryAfter * 1000);
        continue;
      }

      if (!response.ok) {
        const body = await response.text().catch(() => "");
        throw new Error(`HTTP ${response.status}: ${response.statusText} ${body ? `— ${body}` : ""}`);
      }

      return (await response.json()) as T;
    } catch (error) {
      const isLastAttempt = attempt === retries;
      if (isLastAttempt) throw error;

      const delay = RETRY_DELAY_MS * attempt;
      console.warn(
        `⚠️ Attempt ${attempt}/${retries} failed: ${error instanceof Error ? error.message : error}. Retrying in ${delay}ms...`
      );
      await sleep(delay);
    }
  }

  throw new Error("Exhausted all retries");
}

export class FootballDataClient {
  private baseUrl: string;
  private headers: Record<string, string>;
  private competitionCode: string;
  private season: number;

  constructor(config: FootballDataConfig) {
    this.baseUrl = config.baseUrl;
    this.headers = {
      "X-Auth-Token": config.apiKey,
    };
    this.competitionCode = config.competitionCode;
    this.season = config.season;
  }

  // List all matches for the competition. The free tier returns the configured
  // current season by default; we pass season explicitly to be safe.
  async getCompetitionMatches(statusFilter?: string): Promise<FdMatchesResponse["matches"]> {
    const params = new URLSearchParams({ season: String(this.season) });
    if (statusFilter) params.set("status", statusFilter);

    const url = `${this.baseUrl}/v4/competitions/${this.competitionCode}/matches?${params}`;
    console.log(`📡 GET ${url}`);

    const data = await fetchWithRetry<FdMatchesResponse>(url, this.headers);
    const count = data.count ?? data.matches?.length ?? 0;
    console.log(`   → ${count} matches returned`);
    return data.matches ?? [];
  }

  async getMatchDetail(matchId: number): Promise<FdMatchDetail> {
    const url = `${this.baseUrl}/v4/matches/${matchId}`;
    console.log(`📡 GET ${url}`);

    const data = await fetchWithRetry<FdMatchDetail>(url, this.headers);
    return data;
  }

  // List all teams (with squads) participating in the competition.
  // Single API call returns all 48 teams + their squad arrays.
  async getCompetitionTeams(): Promise<FdTeamWithSquad[]> {
    const params = new URLSearchParams({ season: String(this.season) });
    const url = `${this.baseUrl}/v4/competitions/${this.competitionCode}/teams?${params}`;
    console.log(`📡 GET ${url}`);

    const data = await fetchWithRetry<FdCompetitionTeamsResponse>(url, this.headers);
    const count = data.count ?? data.teams?.length ?? 0;
    console.log(`   → ${count} teams returned`);
    return data.teams ?? [];
  }
}

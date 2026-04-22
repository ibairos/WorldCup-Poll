// ─── API-Football HTTP Client ───────────────────────────
// Handles requests, retries, rate-limit awareness, and error logging.

import type { ApiFootballConfig } from "./config";
import type { ApiFootballResponse, ApiFixture, ApiFixtureEvent } from "./types";

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 2000;

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry<T>(
  url: string,
  headers: Record<string, string>,
  retries = MAX_RETRIES
): Promise<ApiFootballResponse<T>> {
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
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = (await response.json()) as ApiFootballResponse<T>;

      const errors = data.errors;
      const hasErrors =
        (Array.isArray(errors) && errors.length > 0) ||
        (!Array.isArray(errors) && Object.keys(errors).length > 0);

      if (hasErrors) {
        throw new Error(`API-Football returned errors: ${JSON.stringify(errors)}`);
      }

      return data;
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

export class ApiFootballClient {
  private baseUrl: string;
  private headers: Record<string, string>;
  private league: number;
  private season: number;

  constructor(config: ApiFootballConfig) {
    this.baseUrl = config.baseUrl;
    this.headers = {
      "x-apisports-key": config.apiKey,
    };
    this.league = config.league;
    this.season = config.season;
  }

  async getFixtures(statusFilter?: string): Promise<ApiFixture[]> {
    const params = new URLSearchParams({
      league: String(this.league),
      season: String(this.season),
    });

    if (statusFilter) {
      params.set("status", statusFilter);
    }

    const url = `${this.baseUrl}/fixtures?${params}`;
    console.log(`📡 GET ${url}`);

    const data = await fetchWithRetry<ApiFixture>(url, this.headers);
    console.log(`   → ${data.results} fixtures returned`);
    return data.response;
  }

  async getFixtureEvents(fixtureId: number): Promise<ApiFixtureEvent[]> {
    const url = `${this.baseUrl}/fixtures/events?fixture=${fixtureId}`;
    console.log(`📡 GET ${url}`);

    const data = await fetchWithRetry<ApiFixtureEvent>(url, this.headers);
    console.log(`   → ${data.results} events returned`);
    return data.response;
  }
}

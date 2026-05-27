// ─── Squads Sync: Reconcile Players from football-data.org ──────────
// Per team:
//   1. Fetch the API squad
//   2. Match each API player against our DB players, in order:
//        a. by FootballDataPlayerMapping.externalPlayerId  (strongest)
//        b. by fuzzy name match (findBestPlayerMatch)
//   3. Bucket results into CREATE / UPDATE / LINK / DELETE
//   4. Apply changes (or just return the diff in dry-run mode)
//
// Notes:
//   - Hard-delete is used. TournamentPrediction.playerId is onDelete: SetNull
//     so users' GB / GBL picks are gracefully voided rather than blocking the sync.
//   - DB players without a mapping are NEVER deleted automatically (they may have
//     been added manually). Only players that have a mapping AND are no longer in
//     the API squad get hard-deleted.
//   - Shirt numbers from football-data.org are unreliable on the free tier; when
//     missing we keep the existing DB number on UPDATE/LINK and assign the next
//     free number on CREATE.

import { PrismaClient, type PlayerPosition } from "@prisma/client";
import type { FootballDataClient } from "../football-data/client";
import type { FdTeamWithSquad } from "../football-data/types";
import { fdTeamToCode } from "../football-data/team-mapping";
import {
  normalizeSquadPlayer,
  type NormalizedSquadPlayer,
} from "../football-data/normalizer";
import { findBestPlayerMatch } from "../football-data/player-matcher";

// ─── Public types ────────────────────────────────────────

export type SquadSyncBucket = "CREATE" | "UPDATE" | "LINK" | "DELETE" | "UNCHANGED";

export interface SquadSyncEntry {
  bucket: SquadSyncBucket;
  teamCode: string;
  externalPlayerId: number | null;
  apiName: string | null;
  dbName: string | null;
  // Only populated when there is a "before" state
  before?: { name: string; position: PlayerPosition; number: number } | null;
  after?: { name: string; position: PlayerPosition; number: number } | null;
}

export interface SquadSyncTeamSummary {
  teamCode: string;
  apiTeamName: string;
  apiPlayerCount: number;
  dbPlayerCount: number;
  created: number;
  updated: number;
  linked: number;
  deleted: number;
  unchanged: number;
  // Only populated when there's something noteworthy (errors / unmappable squad / etc.)
  warnings: string[];
}

export interface SquadSyncResult {
  dryRun: boolean;
  totals: {
    created: number;
    updated: number;
    linked: number;
    deleted: number;
    unchanged: number;
    teamsProcessed: number;
    teamsSkipped: number;
  };
  teams: SquadSyncTeamSummary[];
  entries: SquadSyncEntry[];
  errors: string[];
}

export interface SquadSyncOptions {
  dryRun?: boolean;
  teamCode?: string; // limit to one team (matches our DB Team.code)
}

// ─── Internal types ──────────────────────────────────────

interface DbPlayer {
  id: string;
  name: string;
  position: PlayerPosition;
  number: number;
  teamId: string;
  externalPlayerId: number | null;
}

// ─── Entry point ─────────────────────────────────────────

export async function syncSquads(
  client: FootballDataClient,
  prisma: PrismaClient,
  options: SquadSyncOptions = {}
): Promise<SquadSyncResult> {
  const { dryRun = false, teamCode } = options;

  console.log(`\n👥 Syncing squads ${dryRun ? "(DRY RUN)" : ""}${teamCode ? ` — team ${teamCode}` : ""}\n`);

  const fdTeams = await client.getCompetitionTeams();

  const teamRows = await prisma.team.findMany({
    select: { id: true, code: true, name: true },
  });
  const codeToTeamId = new Map(teamRows.map((t) => [t.code, t.id]));

  const result: SquadSyncResult = {
    dryRun,
    totals: {
      created: 0,
      updated: 0,
      linked: 0,
      deleted: 0,
      unchanged: 0,
      teamsProcessed: 0,
      teamsSkipped: 0,
    },
    teams: [],
    entries: [],
    errors: [],
  };

  for (const fdTeam of fdTeams) {
    const code = fdTeamToCode(fdTeam);
    if (!code) {
      const msg = `Unmapped API team: ${fdTeam.name ?? "?"} (tla=${fdTeam.tla ?? "?"})`;
      console.warn(`⚠️ ${msg}`);
      result.errors.push(msg);
      result.totals.teamsSkipped++;
      continue;
    }

    if (teamCode && code !== teamCode) {
      result.totals.teamsSkipped++;
      continue;
    }

    const dbTeamId = codeToTeamId.get(code);
    if (!dbTeamId) {
      const msg = `API team ${fdTeam.name} maps to code "${code}" but no DB team has that code`;
      console.warn(`⚠️ ${msg}`);
      result.errors.push(msg);
      result.totals.teamsSkipped++;
      continue;
    }

    try {
      const summary = await reconcileTeam(prisma, fdTeam, code, dbTeamId, dryRun, result.entries);
      result.teams.push(summary);
      result.totals.created += summary.created;
      result.totals.updated += summary.updated;
      result.totals.linked += summary.linked;
      result.totals.deleted += summary.deleted;
      result.totals.unchanged += summary.unchanged;
      result.totals.teamsProcessed++;
    } catch (e) {
      const msg = `Failed to reconcile team ${code}: ${e instanceof Error ? e.message : e}`;
      console.error(`❌ ${msg}`);
      result.errors.push(msg);
      result.totals.teamsSkipped++;
    }
  }

  console.log(
    `\n📊 Squads sync ${dryRun ? "(DRY RUN) " : ""}complete: ` +
      `${result.totals.created} created, ${result.totals.updated} updated, ` +
      `${result.totals.linked} linked, ${result.totals.deleted} deleted, ` +
      `${result.totals.unchanged} unchanged, ${result.errors.length} errors`
  );

  return result;
}

// ─── Per-team reconciliation ─────────────────────────────

async function reconcileTeam(
  prisma: PrismaClient,
  fdTeam: FdTeamWithSquad,
  teamCode: string,
  dbTeamId: string,
  dryRun: boolean,
  entryAccumulator: SquadSyncEntry[]
): Promise<SquadSyncTeamSummary> {
  // Load DB players for this team along with their mapping (left join)
  const rawDbPlayers = await prisma.player.findMany({
    where: { teamId: dbTeamId },
    include: { footballDataMapping: true },
  });

  const dbPlayers: DbPlayer[] = rawDbPlayers.map((p) => ({
    id: p.id,
    name: p.name,
    position: p.position,
    number: p.number,
    teamId: p.teamId,
    externalPlayerId: p.footballDataMapping?.externalPlayerId ?? null,
  }));

  // Normalize API squad
  const apiSquad: NormalizedSquadPlayer[] = (fdTeam.squad ?? [])
    .map(normalizeSquadPlayer)
    .filter((p): p is NormalizedSquadPlayer => p !== null);

  const summary: SquadSyncTeamSummary = {
    teamCode,
    apiTeamName: fdTeam.name,
    apiPlayerCount: apiSquad.length,
    dbPlayerCount: dbPlayers.length,
    created: 0,
    updated: 0,
    linked: 0,
    deleted: 0,
    unchanged: 0,
    warnings: [],
  };

  if (apiSquad.length === 0) {
    summary.warnings.push("API returned an empty squad; treating as no-op (won't delete DB players)");
    return summary;
  }

  // Track which DB players have been matched (so the rest become DELETE candidates)
  const matchedDbPlayerIds = new Set<string>();
  // Track which shirt numbers are already used in the team (for assigning new ones)
  const usedNumbers = new Set<number>(dbPlayers.map((p) => p.number));

  // Process each API player
  for (const apiPlayer of apiSquad) {
    // 1. Try to match by mapping
    const byMapping = dbPlayers.find((p) => p.externalPlayerId === apiPlayer.externalPlayerId);

    if (byMapping) {
      matchedDbPlayerIds.add(byMapping.id);
      const entry = await applyUpdate(prisma, byMapping, apiPlayer, teamCode, dryRun);
      bumpSummary(summary, entry.bucket);
      entryAccumulator.push(entry);
      continue;
    }

    // 2. Try to match by fuzzy name (only against unmatched DB players)
    const unmatchedCandidates = dbPlayers
      .filter((p) => !matchedDbPlayerIds.has(p.id) && p.externalPlayerId === null)
      .map((p) => ({ id: p.id, name: p.name, teamId: p.teamId }));

    const fuzzy = findBestPlayerMatch(apiPlayer.name, unmatchedCandidates);
    if (fuzzy) {
      const dbPlayer = dbPlayers.find((p) => p.id === fuzzy.player.id)!;
      matchedDbPlayerIds.add(dbPlayer.id);
      const entry = await applyLink(prisma, dbPlayer, apiPlayer, teamCode, dryRun);
      bumpSummary(summary, entry.bucket);
      entryAccumulator.push(entry);
      continue;
    }

    // 3. No match → CREATE
    const entry = await applyCreate(prisma, dbTeamId, apiPlayer, teamCode, usedNumbers, dryRun);
    bumpSummary(summary, entry.bucket);
    entryAccumulator.push(entry);
  }

  // 4. DB players that are mapped but no longer in the API squad → DELETE
  // Unmapped DB players are left alone (they may have been added manually).
  for (const dbPlayer of dbPlayers) {
    if (matchedDbPlayerIds.has(dbPlayer.id)) continue;
    if (dbPlayer.externalPlayerId === null) continue;

    const entry = await applyDelete(prisma, dbPlayer, teamCode, dryRun);
    bumpSummary(summary, entry.bucket);
    entryAccumulator.push(entry);
  }

  return summary;
}

// ─── Bucket appliers ─────────────────────────────────────

async function applyUpdate(
  prisma: PrismaClient,
  dbPlayer: DbPlayer,
  apiPlayer: NormalizedSquadPlayer,
  teamCode: string,
  dryRun: boolean
): Promise<SquadSyncEntry> {
  const newNumber = apiPlayer.shirtNumber ?? dbPlayer.number;
  const noChange =
    dbPlayer.name === apiPlayer.name &&
    dbPlayer.position === apiPlayer.position &&
    dbPlayer.number === newNumber;

  const baseEntry: SquadSyncEntry = {
    bucket: noChange ? "UNCHANGED" : "UPDATE",
    teamCode,
    externalPlayerId: apiPlayer.externalPlayerId,
    apiName: apiPlayer.name,
    dbName: dbPlayer.name,
    before: { name: dbPlayer.name, position: dbPlayer.position, number: dbPlayer.number },
    after: { name: apiPlayer.name, position: apiPlayer.position, number: newNumber },
  };

  if (noChange || dryRun) return baseEntry;

  await prisma.player.update({
    where: { id: dbPlayer.id },
    data: { name: apiPlayer.name, position: apiPlayer.position, number: newNumber },
  });

  return baseEntry;
}

async function applyLink(
  prisma: PrismaClient,
  dbPlayer: DbPlayer,
  apiPlayer: NormalizedSquadPlayer,
  teamCode: string,
  dryRun: boolean
): Promise<SquadSyncEntry> {
  const newNumber = apiPlayer.shirtNumber ?? dbPlayer.number;

  const entry: SquadSyncEntry = {
    bucket: "LINK",
    teamCode,
    externalPlayerId: apiPlayer.externalPlayerId,
    apiName: apiPlayer.name,
    dbName: dbPlayer.name,
    before: { name: dbPlayer.name, position: dbPlayer.position, number: dbPlayer.number },
    after: { name: apiPlayer.name, position: apiPlayer.position, number: newNumber },
  };

  if (dryRun) return entry;

  await prisma.$transaction([
    prisma.footballDataPlayerMapping.create({
      data: { playerId: dbPlayer.id, externalPlayerId: apiPlayer.externalPlayerId },
    }),
    prisma.player.update({
      where: { id: dbPlayer.id },
      data: { name: apiPlayer.name, position: apiPlayer.position, number: newNumber },
    }),
  ]);

  return entry;
}

async function applyCreate(
  prisma: PrismaClient,
  teamId: string,
  apiPlayer: NormalizedSquadPlayer,
  teamCode: string,
  usedNumbers: Set<number>,
  dryRun: boolean
): Promise<SquadSyncEntry> {
  const number = apiPlayer.shirtNumber ?? nextFreeNumber(usedNumbers);
  usedNumbers.add(number);

  const entry: SquadSyncEntry = {
    bucket: "CREATE",
    teamCode,
    externalPlayerId: apiPlayer.externalPlayerId,
    apiName: apiPlayer.name,
    dbName: null,
    before: null,
    after: { name: apiPlayer.name, position: apiPlayer.position, number },
  };

  if (dryRun) return entry;

  const created = await prisma.player.create({
    data: {
      name: apiPlayer.name,
      position: apiPlayer.position,
      number,
      teamId,
      footballDataMapping: {
        create: { externalPlayerId: apiPlayer.externalPlayerId },
      },
    },
  });

  // Reflect the new id in the entry for UI debugging if desired
  entry.dbName = created.name;
  return entry;
}

async function applyDelete(
  prisma: PrismaClient,
  dbPlayer: DbPlayer,
  teamCode: string,
  dryRun: boolean
): Promise<SquadSyncEntry> {
  const entry: SquadSyncEntry = {
    bucket: "DELETE",
    teamCode,
    externalPlayerId: dbPlayer.externalPlayerId,
    apiName: null,
    dbName: dbPlayer.name,
    before: { name: dbPlayer.name, position: dbPlayer.position, number: dbPlayer.number },
    after: null,
  };

  if (dryRun) return entry;

  // Cascade rules in the schema take care of:
  //   - Goal records (Cascade)
  //   - MatchLineup records (Cascade)
  //   - FootballDataPlayerMapping (Cascade via player)
  //   - TournamentPrediction.playerId (SetNull)
  //   - TournamentResult.playerId (NoAction → may need cleanup if results are set)
  await prisma.player.delete({ where: { id: dbPlayer.id } });

  return entry;
}

// ─── Helpers ─────────────────────────────────────────────

function bumpSummary(summary: SquadSyncTeamSummary, bucket: SquadSyncBucket): void {
  switch (bucket) {
    case "CREATE":
      summary.created++;
      break;
    case "UPDATE":
      summary.updated++;
      break;
    case "LINK":
      summary.linked++;
      break;
    case "DELETE":
      summary.deleted++;
      break;
    case "UNCHANGED":
      summary.unchanged++;
      break;
  }
}

function nextFreeNumber(used: Set<number>): number {
  // Conventional shirt numbers go 1–99. Walk and find a gap.
  for (let n = 1; n <= 99; n++) {
    if (!used.has(n)) return n;
  }
  // Fallback (extremely unlikely): pick a high number unlikely to clash.
  let n = 100;
  while (used.has(n)) n++;
  return n;
}

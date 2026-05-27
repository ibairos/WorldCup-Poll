#!/usr/bin/env tsx
// ─── football-data.org Sync CLI ─────────────────────────
// Usage:
//   npx tsx scripts/football-sync.ts --mode=bootstrap                       # Link matches (run once)
//   npx tsx scripts/football-sync.ts --mode=update                          # Sync finished matches
//   npx tsx scripts/football-sync.ts --mode=single --match=12345            # Sync one match
//   npx tsx scripts/football-sync.ts --mode=squads                          # Reconcile all squads
//   npx tsx scripts/football-sync.ts --mode=squads --team=BR                # One team only
//   npx tsx scripts/football-sync.ts --mode=squads --dry-run                # Preview, no writes
//
// Environment variables required:
//   FOOTBALL_DATA_API_KEY    Your football-data.org API key
//   FOOTBALL_DATA_BASE_URL   (optional) Override base URL
//   DATABASE_URL             PostgreSQL connection string

import { PrismaClient } from "@prisma/client";
import { loadFootballDataConfig } from "../src/lib/football-data/config";
import { FootballDataClient } from "../src/lib/football-data/client";
import { syncFixtures } from "../src/lib/sync/sync-fixtures";
import { syncResults } from "../src/lib/sync/sync-results";
import { syncSquads } from "../src/lib/sync/sync-squads";

function parseArgs(): {
  mode: string;
  externalMatchId?: number;
  teamCode?: string;
  dryRun: boolean;
} {
  const args = process.argv.slice(2);
  let mode = "update";
  let externalMatchId: number | undefined;
  let teamCode: string | undefined;
  let dryRun = false;

  for (const arg of args) {
    if (arg.startsWith("--mode=")) {
      mode = arg.split("=")[1];
    } else if (arg.startsWith("--match=")) {
      externalMatchId = parseInt(arg.split("=")[1], 10);
    } else if (arg.startsWith("--team=")) {
      teamCode = arg.split("=")[1];
    } else if (arg === "--dry-run") {
      dryRun = true;
    }
  }

  return { mode, externalMatchId, teamCode, dryRun };
}

async function main() {
  const { mode, externalMatchId, teamCode, dryRun } = parseArgs();

  console.log("⚽ Football Sync (football-data.org)");
  console.log(`   Mode: ${mode}`);
  if (externalMatchId) console.log(`   Match: ${externalMatchId}`);
  if (teamCode) console.log(`   Team: ${teamCode}`);
  if (dryRun) console.log(`   Dry run: yes`);
  console.log();

  const config = loadFootballDataConfig();
  const client = new FootballDataClient(config);
  const prisma = new PrismaClient({ log: ["error", "warn"] });

  try {
    switch (mode) {
      case "bootstrap": {
        const result = await syncFixtures(client, prisma);
        if (result.unmapped.length > 0) {
          console.log("\n⚠️ Unmapped matches (check team-mapping.ts):");
          for (const u of result.unmapped) {
            console.log(`   - ${u}`);
          }
        }
        break;
      }

      case "update": {
        await syncResults(client, prisma);
        break;
      }

      case "single": {
        if (!externalMatchId) {
          console.error("❌ --match=ID is required for single mode");
          process.exit(1);
        }
        await syncResults(client, prisma, { externalMatchId });
        break;
      }

      case "squads": {
        const result = await syncSquads(client, prisma, { dryRun, teamCode });
        if (result.errors.length > 0) {
          console.log("\n⚠️ Errors:");
          for (const e of result.errors) {
            console.log(`   - ${e}`);
          }
        }
        break;
      }

      default:
        console.error(`❌ Unknown mode: ${mode}`);
        console.error("   Valid modes: bootstrap, update, single, squads");
        process.exit(1);
    }

    console.log("\n✅ Sync completed successfully!");
  } catch (error) {
    console.error("\n❌ Sync failed:", error instanceof Error ? error.message : error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();

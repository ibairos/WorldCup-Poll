#!/usr/bin/env tsx
// ─── API-Football Sync CLI ──────────────────────────────
// Usage:
//   npx tsx scripts/api-football-sync.ts --mode=bootstrap   # Link fixtures (run once)
//   npx tsx scripts/api-football-sync.ts --mode=update       # Sync finished matches
//   npx tsx scripts/api-football-sync.ts --mode=single --fixture=12345  # Sync one match
//
// Environment variables required:
//   API_FOOTBALL_KEY       Your API-Football API key
//   API_FOOTBALL_BASE_URL  (optional) Override base URL
//   DATABASE_URL           PostgreSQL connection string

import { PrismaClient } from "@prisma/client";
import { loadApiFootballConfig } from "../src/lib/api-football/config";
import { ApiFootballClient } from "../src/lib/api-football/client";
import { syncFixtures } from "../src/lib/sync/sync-fixtures";
import { syncResults } from "../src/lib/sync/sync-results";

function parseArgs(): { mode: string; fixtureId?: number } {
  const args = process.argv.slice(2);
  let mode = "update";
  let fixtureId: number | undefined;

  for (const arg of args) {
    if (arg.startsWith("--mode=")) {
      mode = arg.split("=")[1];
    } else if (arg.startsWith("--fixture=")) {
      fixtureId = parseInt(arg.split("=")[1], 10);
    }
  }

  return { mode, fixtureId };
}

async function main() {
  const { mode, fixtureId } = parseArgs();

  console.log("⚽ API-Football Sync");
  console.log(`   Mode: ${mode}`);
  if (fixtureId) console.log(`   Fixture: ${fixtureId}`);
  console.log();

  const config = loadApiFootballConfig();
  const client = new ApiFootballClient(config);
  const prisma = new PrismaClient({ log: ["error", "warn"] });

  try {
    switch (mode) {
      case "bootstrap": {
        const result = await syncFixtures(client, prisma);
        if (result.unmapped.length > 0) {
          console.log("\n⚠️ Unmapped fixtures (check team-mapping.ts):");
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
        if (!fixtureId) {
          console.error("❌ --fixture=ID is required for single mode");
          process.exit(1);
        }
        await syncResults(client, prisma, { fixtureId });
        break;
      }

      default:
        console.error(`❌ Unknown mode: ${mode}`);
        console.error("   Valid modes: bootstrap, update, single");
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

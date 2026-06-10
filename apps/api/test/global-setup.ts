/* eslint-disable no-console */
import { execSync } from "child_process";
import { mkdirSync, rmSync, writeFileSync } from "fs";
import { join } from "path";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import {
  CREATED_CONTAINER_FLAG,
  SKIP_FLAG,
  STATE_DIR,
  TEST_PG_CONTAINER,
  testDatabaseUrl,
} from "./constants";

function sh(command: string): string {
  return execSync(command, { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
}

function dockerAvailable(): boolean {
  try {
    sh("docker info");
    return true;
  } catch {
    return false;
  }
}

async function waitForPostgres(url: string, timeoutMs = 60_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const pool = new Pool({ connectionString: url, connectionTimeoutMillis: 2_000 });
    try {
      await pool.query("SELECT 1");
      await pool.end();
      return true;
    } catch {
      await pool.end().catch(() => undefined);
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
  }
  return false;
}

function skip(reason: string): void {
  writeFileSync(SKIP_FLAG, reason);
  console.warn(`\n[integration] SKIPPING integration tests: ${reason}`);
  console.warn(
    "[integration] To run them, start Docker (the suite manages a throwaway " +
      `"${TEST_PG_CONTAINER}" Postgres container on port 55434) or set DATABASE_URL_TEST ` +
      "to a reachable Postgres database.\n",
  );
}

export default async function globalSetup(): Promise<void> {
  mkdirSync(STATE_DIR, { recursive: true });
  rmSync(SKIP_FLAG, { force: true });
  rmSync(CREATED_CONTAINER_FLAG, { force: true });

  const url = testDatabaseUrl();
  const usingExternalDb = Boolean(process.env.DATABASE_URL_TEST);

  if (!usingExternalDb) {
    if (!dockerAvailable()) {
      skip("Docker is not available and DATABASE_URL_TEST is not set.");
      return;
    }

    let state = "";
    try {
      state = sh(
        `docker ps -a --filter name=^${TEST_PG_CONTAINER}$ --format "{{.State}}"`,
      );
    } catch {
      state = "";
    }

    try {
      if (!state) {
        console.log(`\n[integration] Starting throwaway Postgres container "${TEST_PG_CONTAINER}" on port 55434...`);
        sh(
          `docker run -d --name ${TEST_PG_CONTAINER} ` +
            "-e POSTGRES_USER=finditmm -e POSTGRES_PASSWORD=finditmm -e POSTGRES_DB=finditmm_test " +
            "-p 55434:5432 postgres:16-alpine",
        );
        writeFileSync(CREATED_CONTAINER_FLAG, TEST_PG_CONTAINER);
      } else if (state !== "running") {
        sh(`docker start ${TEST_PG_CONTAINER}`);
      }
    } catch (err) {
      skip(`Failed to start the test Postgres container: ${(err as Error).message}`);
      return;
    }
  }

  if (!(await waitForPostgres(url))) {
    skip(`Postgres at ${url} did not become ready within 60s.`);
    return;
  }

  const pool = new Pool({ connectionString: url });
  try {
    await migrate(drizzle(pool), {
      migrationsFolder: join(__dirname, "../src/database/migrations"),
    });
  } finally {
    await pool.end();
  }
  console.log("[integration] Test database ready (migrations applied).");
}

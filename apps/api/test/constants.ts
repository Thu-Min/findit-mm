import { join } from "path";

/** Throwaway Postgres container managed by global-setup (port chosen to avoid collisions). */
export const TEST_PG_CONTAINER = "findit-test-pg";
export const DEFAULT_TEST_DATABASE_URL =
  "postgresql://finditmm:finditmm@127.0.0.1:55434/finditmm_test";

export const STATE_DIR = join(__dirname, ".state");
export const SKIP_FLAG = join(STATE_DIR, "skip-integration");
export const CREATED_CONTAINER_FLAG = join(STATE_DIR, "created-container");

export function testDatabaseUrl(): string {
  return process.env.DATABASE_URL_TEST ?? DEFAULT_TEST_DATABASE_URL;
}

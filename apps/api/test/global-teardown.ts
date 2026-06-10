/* eslint-disable no-console */
import { execSync } from "child_process";
import { existsSync, rmSync } from "fs";
import { CREATED_CONTAINER_FLAG, TEST_PG_CONTAINER } from "./constants";

export default async function globalTeardown(): Promise<void> {
  if (!existsSync(CREATED_CONTAINER_FLAG)) return;

  if (process.env.KEEP_TEST_DB === "1") {
    console.log(
      `[integration] KEEP_TEST_DB=1 — leaving container "${TEST_PG_CONTAINER}" running.`,
    );
    return;
  }

  try {
    execSync(`docker rm -f ${TEST_PG_CONTAINER}`, { stdio: "ignore" });
    console.log(`[integration] Removed throwaway container "${TEST_PG_CONTAINER}".`);
  } catch {
    console.warn(`[integration] Could not remove container "${TEST_PG_CONTAINER}" — remove it manually.`);
  } finally {
    rmSync(CREATED_CONTAINER_FLAG, { force: true });
  }
}

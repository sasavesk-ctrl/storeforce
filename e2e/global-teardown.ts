import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Nach allen Browser-Tests: Testmandate aus e2e/plattform.spec.ts wieder entfernen,
 * damit sie sich in der lokalen Mandantenliste nicht ansammeln.
 */
export default function globalTeardown() {
  const sql = readFileSync(path.join(__dirname, "../supabase/scripts/remove-test-companies.sql"), "utf8");
  try {
    execFileSync("docker", ["exec", "-i", "supabase_db_storeforce", "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-q"], {
      input: sql,
      stdio: ["pipe", "ignore", "pipe"],
    });
  } catch (error) {
    console.warn("Testmandate konnten nicht entfernt werden:", (error as Error).message);
  }
}

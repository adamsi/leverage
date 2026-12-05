/** Applies db/schema.sql (create-only, idempotent). Runs once per deploy in `vercel-build`, never at request time. */
import { readFileSync } from "node:fs";
import postgres from "postgres";

const url = process.env.DB_URL;
if (!url) {
  console.error("[db-apply] DB_URL is not set");
  process.exit(1);
}
const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
const sql = postgres(url, { prepare: false, max: 1, ssl: local ? false : "require", onnotice: () => {} });
try {
  await sql.unsafe(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
  console.info("[db-apply] schema applied");
} finally {
  await sql.end();
}

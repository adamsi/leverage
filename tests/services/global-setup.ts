import { fileURLToPath } from "node:url";
import postgres from "postgres";

/** Apply db/schema.sql twice: the second run proves the schema is idempotent. */
export default async function setup() {
  const sql = postgres(process.env.TEST_DB_URL ?? "postgresql://postgres@127.0.0.1:5432/leverage_test", { onnotice: () => {} });
  const schema = fileURLToPath(new URL("../../db/schema.sql", import.meta.url));
  try {
    await sql.file(schema);
    await sql.file(schema);
  } finally {
    await sql.end();
  }
}

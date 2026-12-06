import "server-only";
import postgres from "postgres";

type Sql = ReturnType<typeof postgres>;
export type Tx = postgres.TransactionSql;
const g = globalThis as unknown as { __sql?: Sql };

/** One small pool per server instance. prepare:false keeps transaction poolers (Supabase :6543) happy. */
export function db(): Sql {
  if (g.__sql) return g.__sql;
  const url = process.env.DB_URL;
  if (!url) throw new Error("DB_URL is not set");
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  g.__sql = postgres(url, {
    prepare: false,
    max: process.env.VERCEL ? 2 : 5,
    idle_timeout: 20,
    connect_timeout: 10,
    ssl: local ? false : "require",
    transform: { ...postgres.camel, undefined: null },
    types: { bigint: { to: 20, from: [20], serialize: (x: number) => String(x), parse: (x: string) => Number(x) } },
  });
  return g.__sql;
}

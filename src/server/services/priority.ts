import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { lastCompleteMonth } from "@/domain/results";
import { buildFacts, priorityQueries, type PriorityRows, type Query } from "@/integrations/priority";
import { addDomain, type Org } from "../stores/org";
import { ensureSource, finishRun, replaceFacts, startRun } from "../stores/data";
import { getConnection, setSyncPaused } from "../stores/priority";

/** The Priority connection stores a login, so it needs a key to encrypt it with. */
export const priorityConfigured = () => Boolean(process.env.SECRETS_KEY);

const key = () => createHash("sha256").update(process.env.SECRETS_KEY ?? "").digest();

/** AES-256-GCM; the result holds the random nonce, the check tag and the data. */
export function encryptSecret(text: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}

export function decryptSecret(stored: string): string {
  const raw = Buffer.from(stored, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
}

/** `code` is shown to the user as a translated sentence; `message` is only logged and stored. */
export class PriorityError extends Error {
  constructor(public code: "priority_auth" | "priority_forms" | "priority_busy" | "priority_too_large" | "priority_timeout" | "priority_unreachable" | "priority_empty", message: string) {
    super(message);
  }
}

export interface PriorityLogin {
  serviceUrl: string;
  username: string;
  password: string;
}

const PAGE = 2000;
const MAX_ROWS = 200_000;
/** The page that runs a sync may take 60 seconds; stop reading in time to save and answer. */
const BUDGET_MS = 40_000;

/** Reads every row of a query, page by page, until Priority returns an empty page. */
async function fetchAll<T>(login: PriorityLogin, q: Query, deadline: number, top = PAGE): Promise<T[]> {
  const rows: T[] = [];
  const auth = Buffer.from(`${login.username}:${login.password}`).toString("base64");
  for (;;) {
    const params = [`$select=${q.select}`, q.filter && `$filter=${encodeURIComponent(q.filter)}`, `$orderby=${q.orderby}`, `$top=${top}`, `$skip=${rows.length}`];
    let res: Response;
    try {
      res = await fetch(`${login.serviceUrl}/${q.entity}?${params.filter(Boolean).join("&")}`, {
        headers: { Authorization: `Basic ${auth}`, Accept: "application/json" },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(Math.max(1, deadline - Date.now())),
      });
    } catch (err) {
      const { name, message } = err as Error;
      throw new PriorityError(name === "TimeoutError" ? "priority_timeout" : "priority_unreachable", `${q.entity}: ${name} ${message}`);
    }
    if (!res.ok) {
      const code = res.status === 401 || res.status === 403 ? "priority_auth" : res.status === 404 ? "priority_forms" : res.status === 429 ? "priority_busy" : "priority_unreachable";
      throw new PriorityError(code, `${q.entity}: HTTP ${res.status}`);
    }
    const page = ((await res.json().catch(() => null)) as { value?: T[] } | null)?.value;
    if (!Array.isArray(page)) throw new PriorityError("priority_unreachable", `${q.entity}: not a Priority answer`);
    if (page.length === 0 || top < PAGE) return rows.concat(page);
    rows.push(...page);
    if (rows.length > MAX_ROWS) throw new PriorityError("priority_too_large", `${q.entity}: more than ${MAX_ROWS} rows`);
  }
}

/**
 * Reads the four forms. The first is read alone: Priority locks a user after a few failed
 * logins, so a wrong password must cost one attempt, not four at once.
 */
async function fetchRows(login: PriorityLogin, lastMonth: string, deadline: number, top?: number): Promise<PriorityRows> {
  const { parts, ...rest } = priorityQueries(lastMonth);
  const first = await fetchAll(login, parts, deadline, top);
  const names = Object.keys(rest) as (keyof typeof rest)[];
  const others = await Promise.all(names.map((n) => fetchAll(login, rest[n], deadline, top)));
  return { parts: first, ...Object.fromEntries(names.map((n, i) => [n, others[i]])) } as unknown as PriorityRows;
}

/** Checks the address and login by reading one row of each form a sync needs. */
export async function testPriority(login: PriorityLogin): Promise<void> {
  await fetchRows(login, lastCompleteMonth(new Date()), Date.now() + 20_000, 1);
}

const SYNCED = ["sales", "inventory", "finance"] as const;

export type PrioritySyncResult = { ok: true; records: number } | { ok: false; code: string };

/**
 * Reads the last months from Priority and replaces this connection's rows with them.
 * Each of the three sources gets a run that ends succeeded or failed with the real reason.
 */
export async function syncPriority(org: Org): Promise<PrioritySyncResult> {
  const conn = await getConnection(org.id);
  if (!conn) return { ok: false, code: "priority_not_connected" };
  const t0 = Date.now();
  const runs = await Promise.all(
    SYNCED.map(async (category) => {
      const sourceId = await ensureSource(org.id, "priority", category);
      return { category, sourceId, runId: await startRun(org.id, sourceId), done: false };
    }),
  );
  try {
    const login = { serviceUrl: conn.serviceUrl, username: conn.username, password: decryptSecret(conn.secret) };
    const lastMonth = lastCompleteMonth(new Date());
    const rows = await fetchRows(login, lastMonth, t0 + BUDGET_MS);
    const facts = buildFacts(rows, lastMonth);
    if (SYNCED.every((c) => facts[c].length === 0)) throw new PriorityError("priority_empty", "No finalised invoices or stock in the period");
    let records = 0;
    for (const run of runs) {
      const n = await replaceFacts(org.id, run.sourceId, run.category, facts[run.category] as never[], { allMonths: true });
      await finishRun(org.id, run.runId, run.sourceId, { records: n });
      run.done = true;
      if (n > 0) await addDomain(org.id, run.category);
      records += n;
    }
    await setSyncPaused(org.id, false);
    console.info(JSON.stringify({
      event: "priority_sync", org: org.id, ms: Date.now() - t0, records,
      read: Object.fromEntries(Object.entries(rows).map(([name, list]) => [name, list.length])),
    }));
    return { ok: true, records };
  } catch (err) {
    const error = (err as Error).message || "Unknown error";
    const code = err instanceof PriorityError ? err.code : "priority_failed";
    console.error(JSON.stringify({ event: "priority_sync", org: org.id, ms: Date.now() - t0, outcome: "failed", code, error }));
    for (const run of runs) if (!run.done) await finishRun(org.id, run.runId, run.sourceId, { error });
    // Priority locks a user after a few failed logins, so the nightly sync must not keep trying a refused one.
    if (code === "priority_auth") await setSyncPaused(org.id, true);
    return { ok: false, code };
  }
}

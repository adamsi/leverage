import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { lastCompleteMonth } from "@/domain/results";
import { decryptSecret, encryptSecret, syncPriority } from "@/server/services/priority";
import { getConnection, saveConnection } from "@/server/stores/priority";
import { count, makeOrg, setupTestDb } from "./helpers";

setupTestDb();

const month = lastCompleteMonth(new Date());
const PARTS = [{ PARTNAME: "LAMP", TYPE: "R", FAMILYDES: "Lamps", COST: 40, PRICE: 0, BASEPLPRICE: 100 }];
const SALES = [{ IV: 1, IVDATE: `${month}-05T00:00:00Z`, DEBIT: "D", CUSTNAME: "C1", PARTNAME: "LAMP", TQUANT: 2, PRICE: 100, DISPRICE: 200, EXCH: 1 }];
const BALANCES = [{ PARTNAME: "LAMP", TBALANCE: 9 }];

/** A pretend Priority: answers each form with its rows on the first page and nothing after. */
function fakePriority(status = 200) {
  const calls: { url: string; auth: string }[] = [];
  vi.stubGlobal("fetch", async (url: string, init: { headers: Record<string, string> }) => {
    calls.push({ url, auth: init.headers.Authorization });
    if (status !== 200) return new Response("no", { status });
    const form = new URL(url).pathname.split("/").at(-1);
    const rows = { SALESINVOICEITEMS: SALES, PURCHASEINVOICEITEMS: [], LOGPART: PARTS, PARTBAL: BALANCES }[form!] ?? [];
    return Response.json({ value: url.includes("$skip=0") ? rows : [] });
  });
  return calls;
}

async function connectedOrg() {
  const { org } = await makeOrg("p", { dataMode: "real" });
  await saveConnection(org.id, { serviceUrl: "https://erp.example.com/odata/Priority/tabula.ini/acme", username: "token-1", secret: encryptSecret("PAT") });
  return org;
}

const runs = (orgId: string) =>
  db()<{ category: string; kind: string; status: string; records: number; error: string | null }[]>`
    select s.category, s.kind, r.status, r.records, r.error from sync_runs r join data_sources s on s.id = r.source_id
    where r.org_id = ${orgId} order by s.category`;

describe("Priority sync", () => {
  beforeEach(() => vi.stubEnv("SECRETS_KEY", "test-key"));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("stores the login encrypted", async () => {
    const org = await connectedOrg();
    const saved = (await getConnection(org.id))!;
    expect(saved.secret).not.toContain("PAT");
    expect(decryptSecret(saved.secret)).toBe("PAT");
    vi.stubEnv("SECRETS_KEY", "another-key");
    expect(() => decryptSecret(saved.secret)).toThrow();
  });

  it("reads the forms with the saved login and stores sales, stock and costs as Priority sources", async () => {
    const calls = fakePriority();
    const org = await connectedOrg();
    expect(await syncPriority(org)).toEqual({ ok: true, records: 7 });

    expect(calls.every((c) => c.auth === `Basic ${Buffer.from("token-1:PAT").toString("base64")}`)).toBe(true);
    expect(calls.every((c) => c.url.startsWith("https://erp.example.com/odata/Priority/tabula.ini/acme/"))).toBe(true);
    expect(await runs(org.id)).toEqual([
      { category: "finance", kind: "priority", status: "succeeded", records: 0, error: null },
      { category: "inventory", kind: "priority", status: "succeeded", records: 6, error: null },
      { category: "sales", kind: "priority", status: "succeeded", records: 1, error: null },
    ]);
    const [sale] = await db()`select gross_revenue, cogs, orders from sales_facts where org_id = ${org.id}`;
    expect(sale).toEqual({ grossRevenue: 20000, cogs: 8000, orders: 1 });

    // A second sync replaces the rows instead of adding to them.
    await syncPriority(org);
    expect(await count("sales_facts", org.id)).toBe(1);
    expect(await count("inventory_facts", org.id)).toBe(6);
  });

  it("ends every run as failed with the reason when Priority refuses the login", async () => {
    const calls = fakePriority(401);
    const org = await connectedOrg();
    expect(await syncPriority(org)).toEqual({ ok: false, code: "priority_auth" });
    expect(calls).toHaveLength(1); // one failed login, not four: Priority locks a user after a few
    const failed = await runs(org.id);
    expect(failed.map((r) => r.status)).toEqual(["failed", "failed", "failed"]);
    expect(failed[0].error).toMatch(/HTTP 401/);
    expect(await count("sales_facts", org.id)).toBe(0);
  });

  it("says so when the business is not connected", async () => {
    const { org } = await makeOrg("q");
    expect(await syncPriority(org)).toEqual({ ok: false, code: "priority_not_connected" });
  });
});

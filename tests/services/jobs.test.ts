import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { lastCompleteMonth } from "@/domain/results";
import { runNightlyStep } from "@/server/services/jobs";
import { encryptSecret } from "@/server/services/priority";
import { lastJob } from "@/server/stores/jobs";
import { getConnection, saveConnection } from "@/server/stores/priority";
import { adminActivity } from "@/server/stores/admin";
import { count, makeOrg, setupTestDb } from "./helpers";

setupTestDb();

const month = lastCompleteMonth(new Date());
const ROWS: Record<string, unknown[]> = {
  LOGPART: [{ PARTNAME: "LAMP", TYPE: "R", FAMILYDES: "Lamps", COST: 40, PRICE: 0, BASEPLPRICE: 100 }],
  SALESINVOICEITEMS: [{ IV: 1, IVDATE: `${month}-05T00:00:00Z`, DEBIT: "D", CUSTNAME: "C1", PARTNAME: "LAMP", TQUANT: 2, PRICE: 100, DISPRICE: 200, EXCH: 1 }],
  PARTBAL: [{ PARTNAME: "LAMP", TBALANCE: 9 }],
};

/** A pretend Priority that counts how often it is called. */
function fakePriority(status = 200) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    calls.push(url);
    if (status !== 200) return new Response("no", { status });
    const form = new URL(url).pathname.split("/").at(-1)!;
    return Response.json({ value: url.includes("$skip=0") ? (ROWS[form] ?? []) : [] });
  });
  return calls;
}

async function connectedOrg(name: string, dataMode: "real" | "simulated" = "real") {
  const { org } = await makeOrg(name, { dataMode });
  await saveConnection(org.id, { serviceUrl: "https://erp.example.com/odata/Priority/tabula.ini/acme", username: "token-1", secret: encryptSecret("PAT") });
  return org;
}

/** What the cron route does: ask again while there is more. */
async function runNight() {
  let steps = 0;
  for (;;) {
    const { ran, more } = await runNightlyStep();
    if (ran) steps++;
    if (!more) return steps;
  }
}

const jobs = (orgId: string) => db()<{ status: string; error: string | null; records: number }[]>`select status, error, records from jobs where org_id = ${orgId} order by run_on`;

describe("Nightly Priority sync", () => {
  beforeEach(() => vi.stubEnv("SECRETS_KEY", "test-key"));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("syncs and re-analyzes a business on its own data, in two steps, once a night", async () => {
    const calls = fakePriority();
    const org = await connectedOrg("a");
    expect(await runNight()).toBe(2); // the sync, then the analysis

    expect(await jobs(org.id)).toEqual([{ status: "succeeded", error: null, records: 7 }]);
    expect(await count("sales_facts", org.id)).toBe(1);
    const [run] = await db()`select status from analysis_runs where org_id = ${org.id}`;
    expect(run.status).toBe("succeeded");

    // The cron calling again the same night does nothing: no second job, no second read of Priority.
    const before = calls.length;
    expect(await runNight()).toBe(0);
    expect(calls.length).toBe(before);
    expect(await count("jobs", org.id)).toBe(1);
  });

  it("only syncs a business that is still on demo data, and skips businesses without a connection", async () => {
    fakePriority();
    const demo = await connectedOrg("demo", "simulated");
    const { org: other } = await makeOrg("no-priority");
    expect(await runNight()).toBe(1);
    expect((await jobs(demo.id))[0].status).toBe("succeeded");
    expect(await count("analysis_runs", demo.id)).toBe(0);
    expect(await count("jobs", other.id)).toBe(0);
  });

  it("retries a failed night the next night", async () => {
    fakePriority(500);
    const org = await connectedOrg("b");
    await runNight();
    expect(await jobs(org.id)).toEqual([{ status: "failed", error: "priority_unreachable", records: 0 }]);
    expect((await lastJob(org.id))?.error).toBe("priority_unreachable");

    await db()`update jobs set run_on = run_on - 1 where org_id = ${org.id}`; // a day passes
    fakePriority();
    await runNight();
    expect((await jobs(org.id)).map((j) => j.status)).toEqual(["failed", "succeeded"]);
  });

  it("does not retry a refused login until the login is saved again", async () => {
    const calls = fakePriority(401);
    const org = await connectedOrg("c");
    await runNight();
    expect(await jobs(org.id)).toEqual([{ status: "failed", error: "priority_auth", records: 0 }]);
    expect((await getConnection(org.id))?.syncPaused).toBe(true);
    expect(calls).toHaveLength(1);

    await db()`update jobs set run_on = run_on - 1 where org_id = ${org.id}`;
    await runNight();
    expect(calls).toHaveLength(1); // Priority was not asked again
    expect(await count("jobs", org.id)).toBe(1);

    await saveConnection(org.id, { serviceUrl: "https://erp.example.com/odata/Priority/tabula.ini/acme", username: "token-2", secret: encryptSecret("PAT") });
    fakePriority();
    await runNight();
    expect((await jobs(org.id)).map((j) => j.status)).toEqual(["failed", "succeeded"]);
  });

  it("closes a job an earlier night left unfinished, and shows jobs in the admin activity", async () => {
    fakePriority();
    const org = await connectedOrg("d");
    await db()`insert into jobs (org_id, kind, run_on, status, started_at) values (${org.id}, 'priority_sync', current_date - 1, 'syncing', now() - interval '1 day')`;
    await runNight();
    expect(await jobs(org.id)).toEqual([
      { status: "failed", error: "Timed out", records: 0 },
      { status: "succeeded", error: null, records: 7 },
    ]);
    const rows = (await adminActivity()).filter((r) => r.kind === "job");
    expect(rows.map((r) => r.status).sort()).toEqual(["failed", "succeeded"]);
    expect((await adminActivity(true)).some((r) => r.kind === "job" && r.error === "Timed out")).toBe(true);
  });

  it("does nothing without the key that decrypts the logins", async () => {
    vi.stubEnv("SECRETS_KEY", "");
    const org = await connectedOrg("e");
    expect(await runNight()).toBe(0);
    expect(await count("jobs", org.id)).toBe(0);
  });
});

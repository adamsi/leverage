import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { runAnalysis } from "@/server/services/analysis";
import { importTable, syncSimulated } from "@/server/services/sources";
import { recordOutcome, transition } from "@/server/services/workflow";
import { getOpportunity, listOpportunities, listOutcomes } from "@/server/stores/opportunities";
import { countRowsInMonths, loadDatasets } from "@/server/stores/data";
import { createOrg, updateOrg } from "@/server/stores/org";
import { saveAnalysis, startAnalysis } from "@/server/stores/analysis";
import { parseFile, suggestMapping } from "@/integrations/file-import";
import { count, FACT_TABLES, makeOrg, setupTestDb } from "./helpers";

setupTestDb();

const factCounts = async (orgId: string) => Promise.all(FACT_TABLES.map((t) => count(t, orgId)));
const MARKETING_CSV = "Date,Platform,Amount Spent,Clicks\n2026-09,Meta Ads,\"1,200.50\",800\n2026-10,Meta Ads,1300,900\n2026-10,Google Ads,900,700\n";

async function importMarketing(org: Awaited<ReturnType<typeof makeOrg>>["org"]) {
  const bytes = Buffer.from(MARKETING_CSV);
  const table = await parseFile("ads.csv", bytes);
  return importTable(org, "upload", "marketing", { name: "ads.csv", bytes }, table, suggestMapping("marketing", table.headers));
}

describe("simulated sync", () => {
  it("is idempotent: syncing twice keeps the same row counts, and every run succeeds", async () => {
    const { org } = await makeOrg("a");
    expect(await syncSimulated(org)).toEqual({ ok: true, error: undefined });
    const first = await factCounts(org.id);
    expect(first.every((n) => n > 0)).toBe(true);
    expect(await syncSimulated(org)).toMatchObject({ ok: true });
    expect(await factCounts(org.id)).toEqual(first);

    const runs = await db()<{ status: string; records: number }[]>`select status, records from sync_runs where org_id = ${org.id}`;
    expect(runs).toHaveLength(8);
    expect(runs.every((r) => r.status === "succeeded" && r.records > 0)).toBe(true);
    expect(await count("data_sources", org.id)).toBe(4);
  });
});

describe("analysis and workflow", () => {
  it("finds 6 opportunities with template narratives when AI is off", async () => {
    const { org } = await makeOrg("a");
    await updateOrg(org.id, { aiEnabled: false });
    await syncSimulated(org);
    expect(await runAnalysis({ ...org, aiEnabled: false })).toEqual({ ok: true, findings: 6 });
    const opps = await listOpportunities(org.id, "simulated");
    expect(opps.map((o) => o.analyzer).sort()).toEqual(["ad_spend", "growth", "inventory", "ops_cost", "retention", "returns"]);
    expect(opps.every((o) => o.narrative.he.source === "template" && o.narrative.en.source === "template" && o.status === "new" && o.detected)).toBe(true);
    const [run] = await db()<{ status: string; findingsCount: number }[]>`select status, findings_count from analysis_runs where org_id = ${org.id}`;
    expect(run).toEqual({ status: "succeeded", findingsCount: 6 });
  });

  it("re-running analysis keeps status, implementation date and outcomes (AC7)", async () => {
    const { org, userId } = await makeOrg("a");
    await syncSimulated(org);
    await runAnalysis(org);
    const [opp] = await listOpportunities(org.id, "simulated");

    expect(await transition(org.id, userId, opp.id, "accept", {})).toEqual({ ok: true });
    expect(await transition(org.id, userId, opp.id, "implement", {})).toMatchObject({ ok: false, error: { code: "missing_date" } });
    expect(await transition(org.id, userId, opp.id, "implement", { implementedOn: "2026-09-15" })).toEqual({ ok: true });
    expect(await recordOutcome(org.id, userId, opp.id, { month: "2026-08", actualImpact: 1, note: null })).toMatchObject({ ok: false, error: { code: "month_before_implementation" } });
    expect(await recordOutcome(org.id, userId, opp.id, { month: "2026-09", actualImpact: 150_000, note: "first month" })).toEqual({ ok: true });
    expect(await recordOutcome(org.id, userId, opp.id, { month: "2026-10", actualImpact: 210_000, note: null })).toEqual({ ok: true });

    expect(await runAnalysis(org)).toEqual({ ok: true, findings: 6 });
    const after = await listOpportunities(org.id, "simulated");
    expect(after).toHaveLength(6);
    const same = after.find((o) => o.id === opp.id)!;
    expect(same).toMatchObject({ status: "implemented", implementedOn: "2026-09-15", detected: true });
    expect((await listOutcomes(org.id, opp.id)).map((o) => [o.month, o.actualImpact])).toEqual([
      ["2026-09", 150_000],
      ["2026-10", 210_000],
    ]);
    const [{ n: events }] = await db()<{ n: number }[]>`select count(*)::int as n from opportunity_events where opportunity_id = ${opp.id}`;
    expect(events).toBe(2);
  });

  it("rejects invalid transitions and outcomes before implementation", async () => {
    const { org, userId } = await makeOrg("a");
    await syncSimulated(org);
    await runAnalysis(org);
    const [opp] = await listOpportunities(org.id, "simulated");
    expect(await transition(org.id, userId, opp.id, "implement", { implementedOn: "2026-10-01" })).toMatchObject({ ok: false, error: { code: "invalid_transition" } });
    expect(await transition(org.id, userId, opp.id, "reopen", {})).toMatchObject({ ok: false, error: { code: "invalid_transition" } });
    expect(await recordOutcome(org.id, userId, opp.id, { month: "2026-10", actualImpact: 1, note: null })).toMatchObject({ ok: false, error: { code: "not_implemented" } });
    expect((await getOpportunity(org.id, opp.id))!.status).toBe("new");
  });
});

describe("org isolation", () => {
  it("org B cannot read, change or record results on org A's opportunity", async () => {
    const a = await makeOrg("a");
    const b = await makeOrg("b");
    await syncSimulated(a.org);
    await runAnalysis(a.org);
    const [opp] = await listOpportunities(a.org.id, "simulated");

    expect(await getOpportunity(b.org.id, opp.id)).toBeNull();
    expect(await listOpportunities(b.org.id, "simulated")).toEqual([]);
    expect(await transition(b.org.id, b.userId, opp.id, "accept", {})).toMatchObject({ ok: false, error: { code: "not_found" } });
    expect(await recordOutcome(b.org.id, b.userId, opp.id, { month: "2026-10", actualImpact: 1, note: null })).toMatchObject({ ok: false, error: { code: "not_found" } });
    expect(await getOpportunity(a.org.id, "not-a-uuid")).toBeNull();
    expect((await getOpportunity(a.org.id, opp.id))!.status).toBe("new");
    expect(await loadDatasets(b.org.id, "simulated")).toEqual({ sales: [], marketing: [], inventory: [], finance: [] });
  });
});

describe("file import", () => {
  it("inserts rows from an upload, and the same file again is a no-op duplicate", async () => {
    const { org } = await makeOrg("a", { dataMode: "real" });
    expect(await importMarketing(org)).toEqual({ ok: true, records: 3, duplicate: false });
    expect(await count("marketing_facts", org.id)).toBe(3);
    const [src] = await db()<{ kind: string; isSimulated: boolean; status: string }[]>`select kind, is_simulated, status from data_sources where org_id = ${org.id}`;
    expect(src).toEqual({ kind: "upload", isSimulated: false, status: "ok" });

    expect(await importMarketing(org)).toEqual({ ok: true, records: 0, duplicate: true });
    expect(await count("marketing_facts", org.id)).toBe(3);
  });

  it("returns row errors and imports nothing for an invalid file", async () => {
    const { org } = await makeOrg("a", { dataMode: "real" });
    const bytes = Buffer.from("Date,Platform,Amount Spent\nnope,Meta Ads,abc\n");
    const table = await parseFile("bad.csv", bytes);
    const r = await importTable(org, "upload", "marketing", { name: "bad.csv", bytes }, table, suggestMapping("marketing", table.headers));
    expect(r).toMatchObject({ ok: false, code: "invalid_rows" });
    expect(await count("marketing_facts", org.id)).toBe(0);
  });

  it("loadDatasets keeps real and simulated data apart", async () => {
    const { org } = await makeOrg("a");
    await syncSimulated(org);
    await importMarketing(org);
    const real = await loadDatasets(org.id, "real");
    expect(real.sales).toEqual([]);
    expect(real.marketing).toHaveLength(3);
    expect(real.marketing).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ month: "2026-09", channel: "Meta Ads", spend: 120050, clicks: 800 }),
        expect.objectContaining({ month: "2026-10", channel: "Meta Ads", spend: 130000 }),
        expect.objectContaining({ month: "2026-10", channel: "Google Ads", spend: 90000 }),
      ]),
    );
    const sim = await loadDatasets(org.id, "simulated");
    expect(sim.marketing.length).toBeGreaterThan(3);
    expect(sim.marketing.some((r) => r.spend === 120050)).toBe(false);
  });
});

describe("overlapping analysis runs", () => {
  it("running several at once leaves every opportunity detected", async () => {
    const { org } = await makeOrg("a");
    await syncSimulated(org);
    const results = await Promise.all([runAnalysis(org), runAnalysis(org), runAnalysis(org)]);
    expect(results).toEqual([{ ok: true, findings: 6 }, { ok: true, findings: 6 }, { ok: true, findings: 6 }]);
    const opps = await listOpportunities(org.id, "simulated");
    expect(opps).toHaveLength(6);
    expect(opps.every((o) => o.detected)).toBe(true);
    const runs = await db()<{ status: string }[]>`select status from analysis_runs where org_id = ${org.id}`;
    expect(runs.every((r) => r.status !== "running")).toBe(true);
  });

  it("an older run that finishes after a newer one changes nothing", async () => {
    const { org } = await makeOrg("a");
    await syncSimulated(org);
    const older = await startAnalysis(org.id, "simulated", "test");
    expect(await runAnalysis(org)).toEqual({ ok: true, findings: 6 });
    expect(await saveAnalysis(org.id, older, "simulated", "USD", [], { metrics: {} as never, coverage: [] })).toBe("superseded");
    const opps = await listOpportunities(org.id, "simulated");
    expect(opps.filter((o) => o.detected)).toHaveLength(6);
    const [run] = await db()<{ status: string; error: string }[]>`select status, error from analysis_runs where id = ${older}`;
    expect(run).toEqual({ status: "failed", error: "Superseded by a newer run" });
  });

  it("a run left running for over five minutes is closed when the next one starts", async () => {
    const { org } = await makeOrg("a");
    const stuck = await startAnalysis(org.id, "simulated", "test");
    await db()`update analysis_runs set started_at = now() - interval '10 minutes' where id = ${stuck}`;
    await startAnalysis(org.id, "simulated", "test");
    const [run] = await db()<{ status: string }[]>`select status from analysis_runs where id = ${stuck}`;
    expect(run.status).toBe("failed");
  });
});

describe("import replacement", () => {
  const file = (csv: string) => ({ name: "ads.csv", bytes: Buffer.from(csv) });
  const OCT_META = "Date,Platform,Amount Spent\n2026-10,Meta Ads,500\n";
  const OCT_GOOGLE = "Date,Platform,Amount Spent\n2026-10,Google Ads,700\n";
  const load = async (org: Awaited<ReturnType<typeof makeOrg>>["org"], csv: string) => {
    const f = file(csv);
    const table = await parseFile(f.name, f.bytes);
    return importTable(org, "upload", "marketing", f, table, suggestMapping("marketing", table.headers));
  };

  it("counts the rows a new file would replace, and re-importing an overwritten file is not a duplicate", async () => {
    const { org } = await makeOrg("a", { dataMode: "real" });
    expect(await countRowsInMonths(org.id, "upload", "marketing", ["2026-10"])).toBe(0);
    expect(await load(org, OCT_META)).toMatchObject({ ok: true, records: 1, duplicate: false });
    expect(await countRowsInMonths(org.id, "upload", "marketing", ["2026-10"])).toBe(1);
    expect(await countRowsInMonths(org.id, "upload", "marketing", ["2026-09"])).toBe(0);
    expect(await load(org, OCT_GOOGLE)).toMatchObject({ ok: true, records: 1, duplicate: false });
    // The first file's rows were replaced, so importing it again must bring them back.
    expect(await load(org, OCT_META)).toMatchObject({ ok: true, records: 1, duplicate: false });
    expect((await loadDatasets(org.id, "real")).marketing).toEqual([expect.objectContaining({ channel: "Meta Ads", spend: 50000 })]);
    expect(await load(org, OCT_META)).toMatchObject({ ok: true, duplicate: true });
  });

  it("org B's rows are never counted for org A", async () => {
    const a = await makeOrg("a", { dataMode: "real" });
    const b = await makeOrg("b", { dataMode: "real" });
    await load(b.org, OCT_META);
    expect(await countRowsInMonths(a.org.id, "upload", "marketing", ["2026-10"])).toBe(0);
  });
});

describe("guards", () => {
  it("creating an org twice for one user returns the same org", async () => {
    const { org, userId } = await makeOrg("a");
    const input = { name: "again", industryProfile: "retail_ecommerce", currency: "USD", answers: {}, dataMode: "simulated" as const };
    const [x, y] = await Promise.all([createOrg(userId, input), createOrg(userId, input)]);
    expect([x.id, y.id]).toEqual([org.id, org.id]);
    const [{ n }] = await db()<{ n: number }[]>`select count(*)::int as n from organizations`;
    expect(n).toBe(1);
  });

  it("rejects implementation dates and result months in the future", async () => {
    const { org, userId } = await makeOrg("a");
    await syncSimulated(org);
    await runAnalysis(org);
    const [opp] = await listOpportunities(org.id, "simulated");
    await transition(org.id, userId, opp.id, "accept", {});
    expect(await transition(org.id, userId, opp.id, "implement", { implementedOn: "2999-01-01" })).toMatchObject({ ok: false, error: { code: "date_in_future" } });
    expect(await transition(org.id, userId, opp.id, "implement", { implementedOn: "2026-09-15" })).toEqual({ ok: true });
    expect(await recordOutcome(org.id, userId, opp.id, { month: "2999-01", actualImpact: 1, note: null })).toMatchObject({ ok: false, error: { code: "date_in_future" } });
  });
});

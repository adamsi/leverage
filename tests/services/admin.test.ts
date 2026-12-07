import { describe, expect, it } from "vitest";
import { runAnalysis } from "@/server/services/analysis";
import { syncSimulated } from "@/server/services/sources";
import { saveAccessRequest } from "@/server/stores/access";
import { adminActivity, adminBusinesses, adminDaily, adminOverview, adminRequests, adminUsers } from "@/server/stores/admin";
import { failAnalysis, startAnalysis } from "@/server/stores/analysis";
import { makeOrg, setupTestDb } from "./helpers";

setupTestDb();

describe("admin panel queries", () => {
  it("overview, businesses, users and activity describe every business", async () => {
    const a = await makeOrg("alpha");
    const b = await makeOrg("beta", { dataMode: "real" });
    await syncSimulated(a.org);
    expect((await runAnalysis(a.org)).ok).toBe(true);
    await failAnalysis(b.org.id, await startAnalysis(b.org.id, "real", "test"), "boom");

    const o = await adminOverview();
    expect(o).toMatchObject({ users: 2, businesses: 2, realBusinesses: 1, analyses7d: 2, analysesFailed7d: 1, newBusinesses7d: 2 });
    expect(o.openOpportunities).toBeGreaterThan(0);
    expect(o.aiTexts + o.templateTexts).toBe(o.openOpportunities);

    const businesses = await adminBusinesses();
    expect(businesses.map((x) => x.name).sort()).toEqual(["alpha", "beta"]);
    const alpha = businesses.find((x) => x.name === "alpha")!;
    expect(alpha).toMatchObject({ ownerEmail: "alpha@example.com", members: 1, lastAnalysisStatus: "succeeded", openOpportunities: o.openOpportunities });
    expect(alpha.openImpactMonthly).toBeGreaterThan(0);
    expect(businesses.find((x) => x.name === "beta")).toMatchObject({ dataMode: "real", lastAnalysisStatus: "failed", openOpportunities: 0 });

    expect((await adminBusinesses("ALPH")).map((x) => x.name)).toEqual(["alpha"]);
    expect((await adminBusinesses("beta@example")).map((x) => x.name)).toEqual(["beta"]);
    expect(await adminBusinesses("100%")).toEqual([]);

    expect((await adminUsers()).map((u) => [u.email, u.orgName, u.role]).sort()).toEqual([["alpha@example.com", "alpha", "owner"], ["beta@example.com", "beta", "owner"]]);
    expect(await adminUsers("beta")).toHaveLength(1);

    const all = await adminActivity();
    expect(all.filter((r) => r.kind === "analysis")).toHaveLength(2);
    expect(all.some((r) => r.kind === "import" && r.orgName === "alpha")).toBe(true);
    const failed = await adminActivity(true);
    expect(failed).toHaveLength(1);
    expect(failed[0]).toMatchObject({ kind: "analysis", orgName: "beta", status: "failed", error: "boom" });

    const daily = await adminDaily();
    expect(daily).toHaveLength(14);
    expect(daily.at(-1)).toMatchObject({ businesses: 2, analyses: 2 });
  });

  it("lists early-access requests, one per email", async () => {
    const r = { email: "dana@shop.example", name: "Dana", company: "Shop", website: null, phone: null, locale: "he" };
    await saveAccessRequest(r);
    await saveAccessRequest({ ...r, company: "Shop Ltd", phone: "050-0000000" });
    await saveAccessRequest({ ...r, email: "omer@other.example" });
    const rows = await adminRequests();
    expect(rows).toHaveLength(2);
    expect(rows.find((x) => x.email === r.email)).toMatchObject({ company: "Shop Ltd", phone: "050-0000000" });
  });
});

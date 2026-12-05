import { describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { syncSimulated } from "@/server/services/sources";
import { makeOrg, setupTestDb } from "./helpers";

// Make writing inventory rows fail; the other categories use the real store.
vi.mock("@/server/stores/data", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/server/stores/data")>();
  return {
    ...real,
    replaceFacts: (...args: Parameters<typeof real.replaceFacts>) =>
      args[2] === "inventory" ? Promise.reject(new Error("disk full")) : real.replaceFacts(...args),
  };
});

setupTestDb();

describe("failing sync", () => {
  it("records the run as failed with the error, and the others still succeed", async () => {
    const { org } = await makeOrg("a");
    expect(await syncSimulated(org)).toEqual({ ok: false, error: "disk full" });

    const runs = await db()<{ category: string; status: string; error: string | null; records: number }[]>`
      select s.category, r.status, r.error, r.records from sync_runs r join data_sources s on s.id = r.source_id
      where r.org_id = ${org.id} order by s.category`;
    expect(runs).toEqual([
      { category: "finance", status: "succeeded", error: null, records: expect.any(Number) },
      { category: "inventory", status: "failed", error: "disk full", records: 0 },
      { category: "marketing", status: "succeeded", error: null, records: expect.any(Number) },
      { category: "sales", status: "succeeded", error: null, records: expect.any(Number) },
    ]);
    const [src] = await db()<{ status: string; lastError: string; lastSyncedAt: Date | null }[]>`
      select status, last_error, last_synced_at from data_sources where org_id = ${org.id} and category = 'inventory'`;
    expect(src).toEqual({ status: "failed", lastError: "disk full", lastSyncedAt: null });
  });
});

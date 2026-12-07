import { describe, expect, it } from "vitest";
import { buildSnapshot, type SnapshotRow } from "@/domain/snapshot";

const row = (category: SnapshotRow["category"], label: string, value: number, firstMonth = "2026-01", lastMonth = "2026-12"): SnapshotRow =>
  ({ category, label, value, firstMonth, lastMonth });

describe("buildSnapshot", () => {
  it("gives one snapshot per chosen area, in order, and an empty one where there is no data", () => {
    const [sales, finance] = buildSnapshot([row("sales", "Online", 300), row("sales", "Shop", 100), row("marketing", "Ads", 50)], ["sales", "finance"]);
    expect(sales).toEqual({
      category: "sales", total: 400, firstMonth: "2026-01", lastMonth: "2026-12",
      parts: [{ label: "Online", value: 300, share: 0.75 }, { label: "Shop", value: 100, share: 0.25 }],
    });
    expect(finance).toEqual({ category: "finance", total: 0, firstMonth: null, lastMonth: null, parts: [] });
  });

  it("keeps the four largest parts and folds the rest into one", () => {
    const rows = [10, 60, 20, 5, 3, 2].map((v, i) => row("finance", `c${i}`, v));
    const [s] = buildSnapshot(rows, ["finance"]);
    expect(s.parts.map((p) => [p.label, p.value])).toEqual([["c1", 60], ["c2", 20], ["c0", 10], ["c3", 5], [null, 5]]);
    expect(s.parts.reduce((sum, p) => sum + p.share, 0)).toBeCloseTo(1);
  });

  it("shows five parts as they are", () => {
    const [s] = buildSnapshot([1, 2, 3, 4, 5].map((v) => row("sales", `c${v}`, v)), ["sales"]);
    expect(s.parts.map((p) => p.label)).toEqual(["c5", "c4", "c3", "c2", "c1"]);
  });

  it("leaves out parts that are zero or negative, and spans the months of every row", () => {
    const [s] = buildSnapshot([row("sales", "Online", 200, "2026-03", "2026-09"), row("sales", "Refunds", -50, "2026-01", "2026-10")], ["sales"]);
    expect(s).toMatchObject({ total: 200, firstMonth: "2026-01", lastMonth: "2026-10", parts: [{ label: "Online", share: 1 }] });
  });
});

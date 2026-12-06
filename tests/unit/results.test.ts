import { describe, expect, it } from "vitest";
import { lastCompleteMonth, monthsSince, summarizeResults, type ResultInput } from "@/domain/results";

const now = new Date(Date.UTC(2026, 11, 5)); // 2026-12-05

describe("monthsSince", () => {
  it("counts the implementation month itself", () => {
    expect(monthsSince("2026-12-01", now)).toBe(1);
    expect(monthsSince("2026-10-15", now)).toBe(3);
  });
  it("crosses years", () => expect(monthsSince("2025-11-30", now)).toBe(14));
  it("never goes below 1 for future dates", () => expect(monthsSince("2027-03-01", now)).toBe(1));
});

describe("lastCompleteMonth", () => {
  it("is the previous month, across a year boundary too", () => {
    expect(lastCompleteMonth(now)).toBe("2026-11");
    expect(lastCompleteMonth(new Date(Date.UTC(2027, 0, 10)))).toBe("2026-12");
  });
});

describe("summarizeResults", () => {
  const items: ResultInput[] = [
    { id: "a", status: "implemented", impactMonthly: 10_000, implementedOn: "2026-10-01", outcomes: [{ month: "2026-10", actualImpact: 8_000 }, { month: "2026-11", actualImpact: 12_500 }] },
    { id: "b", status: "implemented", impactMonthly: 5_000, implementedOn: "2026-12-02", outcomes: [] },
    { id: "c", status: "accepted", impactMonthly: 99_999, implementedOn: null, outcomes: [{ month: "2026-11", actualImpact: 1 }] },
    { id: "d", status: "new", impactMonthly: 7_777, implementedOn: null, outcomes: [] },
  ];

  it("counts only implemented items: expected = monthly × months live, actual = Σ outcomes", () => {
    const { rows, totals } = summarizeResults(items, now);
    expect(rows).toEqual([
      { id: "a", monthsLive: 3, expected: 30_000, actual: 20_500, variance: -9_500, monthsRecorded: 2 },
      { id: "b", monthsLive: 1, expected: 5_000, actual: 0, variance: -5_000, monthsRecorded: 0 },
    ]);
    expect(totals).toEqual({ expected: 35_000, actual: 20_500, monthlyRunRate: 15_000 });
  });

  it("handles no items", () => expect(summarizeResults([], now)).toEqual({ rows: [], totals: { expected: 0, actual: 0, monthlyRunRate: 0 } }));
});

describe("estimate at implementation", () => {
  it("measures against the stored estimate, not the live one", () => {
    const { rows, totals } = summarizeResults(
      [{ id: "x", status: "implemented", impactMonthly: 900_000, impactAtImplementation: 100_000, implementedOn: "2026-10-15", outcomes: [] }],
      now,
    );
    expect(rows[0].expected).toBe(300_000);
    expect(totals.monthlyRunRate).toBe(100_000);
  });
});

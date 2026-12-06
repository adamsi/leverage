import type { OpportunityStatus } from "./types";

export interface ResultInput {
  id: string;
  status: OpportunityStatus;
  impactMonthly: number;
  impactAtImplementation?: number | null;
  implementedOn: string | null; // YYYY-MM-DD
  outcomes: { month: string; actualImpact: number }[];
}

export interface ResultRow {
  id: string;
  monthsLive: number;
  expected: number; // estimate since implementation (not verified)
  actual: number; // sum of recorded outcomes (verified)
  variance: number;
  monthsRecorded: number;
}

/** Months from the implementation month to `now`, counting the implementation month itself. */
export function monthsSince(implementedOn: string, now: Date): number {
  const [y, m] = implementedOn.split("-").map(Number);
  return Math.max(1, (now.getUTCFullYear() - y) * 12 + (now.getUTCMonth() + 1 - m) + 1);
}

/** The estimate results are measured against: the one from the day it was implemented. */
export const implementedEstimate = (o: Pick<ResultInput, "impactMonthly" | "impactAtImplementation">) => o.impactAtImplementation ?? o.impactMonthly;

/** Expected vs verified, kept separate. Only implemented opportunities count. */
export function summarizeResults(items: ResultInput[], now: Date) {
  const rows: ResultRow[] = items
    .filter((o) => o.status === "implemented" && o.implementedOn)
    .map((o) => {
      const monthsLive = monthsSince(o.implementedOn!, now);
      const expected = implementedEstimate(o) * monthsLive;
      const actual = o.outcomes.reduce((s, x) => s + x.actualImpact, 0);
      return { id: o.id, monthsLive, expected, actual, variance: actual - expected, monthsRecorded: o.outcomes.length };
    });
  return {
    rows,
    totals: {
      expected: rows.reduce((s, r) => s + r.expected, 0),
      actual: rows.reduce((s, r) => s + r.actual, 0),
      monthlyRunRate: items.filter((o) => o.status === "implemented").reduce((s, o) => s + implementedEstimate(o), 0),
    },
  };
}

export function lastCompleteMonth(now: Date): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  return d.toISOString().slice(0, 7);
}

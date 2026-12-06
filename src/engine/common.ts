import type { CalcValue, Level, Msg, Quantity, Unit } from "@/domain/types";
import type { EngineKey } from "./messages";

export const ENGINE_VERSION = "engine-1";
export const WINDOW_MONTHS = 3;

export const sum = <T>(rows: T[], f: (r: T) => number) => rows.reduce((s, r) => s + f(r), 0);
export const uniqueSorted = (xs: string[]) => [...new Set(xs)].sort();
export const q = (name: string, value: number, unit: Unit): Quantity => ({ name, value, unit });
/** Language-neutral text (see messages.ts). */
export const m = (key: EngineKey, params?: Msg["params"]): Msg => (params ? { key, params } : { key });
export const cv = (label: Msg, value: number, unit: Unit): CalcValue => ({ label, value, unit });
/** A bare formatted value for message params, e.g. pct(0.5) → "50%". */
export const pct = (v: number) => q("", v, "percent");
export const money = (cents: number) => q("", cents, "money");
export const round = Math.round;

/** The last `n` months present in the data (the "recent window" analyzers use). */
export function recentMonths(months: string[], n = WINDOW_MONTHS): string[] {
  return uniqueSorted(months).slice(-n);
}

export function coefficientOfVariation(values: number[]): number {
  if (values.length < 2) return 1;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (mean === 0) return 1;
  const variance = values.reduce((a, v) => a + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance) / Math.abs(mean);
}

/** Deterministic confidence from data coverage: history length, completeness and stability. */
export function scoreConfidence(input: { monthsOfHistory: number; completeness: number; cv: number }) {
  const history = Math.min(input.monthsOfHistory / 12, 1);
  // A 33% swing month to month already counts as fully unstable.
  const stability = Math.max(0, 1 - Math.min(input.cv * 3, 1));
  const score = round(40 * history + 35 * input.completeness + 25 * stability);
  const level: Level = score >= 75 ? "high" : score >= 50 ? "medium" : "low";
  return {
    score,
    level,
    drivers: [
      m("conf.history", { n: String(input.monthsOfHistory) }),
      m("conf.complete", { pct: pct(input.completeness) }),
      m("conf.variation", { pct: pct(Math.min(input.cv, 1)) }),
    ],
  };
}

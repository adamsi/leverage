import type { Category, Cents } from "./types";

/** One total from the fact tables, e.g. the revenue of one sales channel. Months are "YYYY-MM". */
export interface SnapshotRow {
  category: Category;
  label: string;
  value: Cents;
  firstMonth: string;
  lastMonth: string;
}

/** A part of the whole. `label` is null for "everything else". */
export interface SnapshotPart {
  label: string | null;
  value: Cents;
  share: number;
}

/** Where one area of data stands. No data: `total` 0, no parts, no months. */
export interface DomainSnapshot {
  category: Category;
  total: Cents;
  firstMonth: string | null;
  lastMonth: string | null;
  parts: SnapshotPart[];
}

const MAX_PARTS = 5;

/** One snapshot per area, in the given order: the largest parts, with the small ones folded into one. */
export function buildSnapshot(rows: SnapshotRow[], domains: Category[]): DomainSnapshot[] {
  return domains.map((category) => {
    const own = rows.filter((r) => r.category === category);
    const positive = own.filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
    const total = positive.reduce((s, r) => s + r.value, 0);
    const top = positive.length > MAX_PARTS ? positive.slice(0, MAX_PARTS - 1) : positive;
    const rest = total - top.reduce((s, r) => s + r.value, 0);
    const parts = [...top.map((r) => ({ label: r.label as string | null, value: r.value })), ...(rest > 0 ? [{ label: null, value: rest }] : [])];
    return {
      category,
      total,
      firstMonth: own.map((r) => r.firstMonth).sort()[0] ?? null,
      lastMonth: own.map((r) => r.lastMonth).sort().at(-1) ?? null,
      parts: parts.map((p) => ({ ...p, share: p.value / total })),
    };
  });
}

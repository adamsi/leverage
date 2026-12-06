import type { Quantity } from "./types";

/** Parse a decimal amount ("1,234.56", "$99") into integer cents. Returns null if not a number. */
export function toCents(input: string | number): number | null {
  if (typeof input === "number") return Number.isFinite(input) ? Math.round(input * 100) : null;
  const cleaned = input.replace(/[^0-9.\-]/g, "");
  if (cleaned === "" || cleaned === "-" || cleaned === ".") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

export function formatMoney(cents: number, currency: string, opts: { compact?: boolean; cents?: boolean } = {}): string {
  const value = cents / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    notation: opts.compact && Math.abs(value) >= 10_000 ? "compact" : "standard",
    maximumFractionDigits: opts.cents ? 2 : opts.compact && Math.abs(value) >= 10_000 ? 1 : 0,
    minimumFractionDigits: opts.cents ? 2 : 0,
  }).format(value);
}

export function formatPercent(fraction: number, digits = 0): string {
  return `${(fraction * 100).toFixed(digits)}%`;
}

export function formatQuantity(q: Pick<Quantity, "value" | "unit">, currency: string, locale: "he" | "en" = "en"): string {
  switch (q.unit) {
    case "money":
      return formatMoney(q.value, currency, { cents: Math.abs(q.value) < 1000 && q.value % 100 !== 0 });
    case "percent":
      return formatPercent(q.value, Math.abs(q.value) < 0.1 && q.value !== 0 ? 1 : 0);
    case "ratio":
      return `${q.value.toFixed(1)}x`;
    case "days":
      return locale === "he" ? `${Math.round(q.value)} ימים` : `${Math.round(q.value)} days`;
    case "count":
      return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(q.value);
  }
}

export const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "ILS"] as const;

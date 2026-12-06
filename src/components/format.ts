import { intlLocale, type Locale } from "@/i18n/config";
import { DICTIONARIES, type Dictionary } from "@/i18n/dictionaries";

export function timeAgo(d: Date | string | null, locale: Locale): string {
  const t = DICTIONARIES[locale].common.time;
  if (!d) return t.never;
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return t.justNow;
  if (s < 3600) return t.minutes(Math.round(s / 60));
  if (s < 86400) return t.hours(Math.round(s / 3600));
  return t.days(Math.round(s / 86400));
}

export const monthName = (m: string, locale: Locale) =>
  new Date(`${m}-01T00:00:00Z`).toLocaleString(intlLocale(locale), { month: "long", year: "numeric", timeZone: "UTC" });

/** Left-to-right isolate, so a signed number like "▲ 3.2%" is not reordered inside Hebrew text. */
const ltr = (s: string) => `⁦${s}⁩`;

export function change(now: number, prev: number | undefined, kind: "money" | "points", locale: Locale): { text: string; good: boolean } | null {
  if (prev == null) return null;
  const t = DICTIONARIES[locale].app.change;
  if (kind === "points") {
    const d = (now - prev) * 100;
    return { text: t.vsLastMonth(ltr(`${d >= 0 ? "▲" : "▼"} ${t.points(Math.abs(d).toFixed(1))}`)), good: d >= 0 };
  }
  if (prev === 0) return null;
  const pct = ((now - prev) / Math.abs(prev)) * 100;
  return { text: t.vsLastMonth(ltr(`${pct >= 0 ? "▲" : "▼"} ${Math.abs(pct).toFixed(1)}%`)), good: pct >= 0 };
}

/** User-facing text for a failed server action: translated by code, else the server's own message. */
export function actionError(t: Dictionary, error: { code: string; message: string }): string {
  return (t.app.errors as Record<string, string>)[error.code] ?? error.message;
}

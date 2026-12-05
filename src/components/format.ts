export function timeAgo(d: Date | string | null): string {
  if (!d) return "never";
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} days ago`;
}

export const monthName = (m: string) =>
  new Date(`${m}-01T00:00:00Z`).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

export function change(now: number, prev: number | undefined, kind: "money" | "points"): { text: string; good: boolean } | null {
  if (prev == null) return null;
  if (kind === "points") {
    const d = (now - prev) * 100;
    return { text: `${d >= 0 ? "▲" : "▼"} ${Math.abs(d).toFixed(1)} pts vs last month`, good: d >= 0 };
  }
  if (prev === 0) return null;
  const pct = ((now - prev) / Math.abs(prev)) * 100;
  return { text: `${pct >= 0 ? "▲" : "▼"} ${Math.abs(pct).toFixed(1)}% vs last month`, good: pct >= 0 };
}

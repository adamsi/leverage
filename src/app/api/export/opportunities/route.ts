import { requireContext } from "@/server/auth";
import { listOpportunities } from "@/server/stores/opportunities";
import { getI18n } from "@/i18n/server";

// Quote every cell; a leading ' stops spreadsheets from running text that starts like a formula.
const cell = (v: string | number) => {
  const s = String(v);
  return `"${(typeof v === "string" && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

/** The current data mode's opportunities as a CSV, in the reader's language. */
export async function GET() {
  const [{ org }, { locale, t }] = await Promise.all([requireContext(), getI18n()]);
  const c = t.common;
  const rows = (await listOpportunities(org.id, org.dataMode)).map((o) => {
    const n = o.narrative[locale];
    return [
      n.title, c.kind[o.finding.kind], c.status[o.status], o.impactMonthly / 100, o.impactLow / 100, o.impactHigh / 100, o.currency,
      c.level[o.confidenceLevel], c.level[o.riskLevel], n.problem, n.recommendedAction,
      o.detected ? t.app.export.yes : t.app.export.no, o.dataMode === "simulated" ? c.simulated : t.app.export.ownData,
    ];
  });
  const csv = [t.app.export.columns, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  // The BOM makes Excel read Hebrew correctly.
  return new Response(`﻿${csv}\r\n`, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="leverage-opportunities.csv"', "Cache-Control": "no-store" },
  });
}

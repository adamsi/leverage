import type { Datasets, Finding } from "@/domain/types";
import type { IndustryProfile } from "../profiles";
import { cv, m, pct, q, round, scoreConfidence, sum, uniqueSorted, coefficientOfVariation } from "../common";
import type { AnalyzerOutcome } from "./types";

/**
 * Growth (Sales × Marketing × Inventory). The fastest-growing profitable category is a place to
 * invest. No money estimate: the growth is already happening; the opportunity is to back it.
 */
export function analyzeGrowth(d: Datasets, p: IndustryProfile): AnalyzerOutcome {
  const months = uniqueSorted(d.sales.map((r) => r.month));
  if (months.length < 6) return { status: "not_applicable", reason: m("cov.ret.needsHistory") };
  const recent = months.slice(-3);
  const before = months.slice(-6, -3);
  const net = (rows: Datasets["sales"]) => sum(rows, (r) => r.grossRevenue - r.discounts - r.returnsAmount);
  const total = net(d.sales.filter((r) => recent.includes(r.month)));
  const stats = uniqueSorted(d.sales.map((r) => r.productCategory)).map((category) => {
    const now = d.sales.filter((r) => r.productCategory === category && recent.includes(r.month));
    const prev = d.sales.filter((r) => r.productCategory === category && before.includes(r.month));
    const nowRev = net(now);
    const prevRev = net(prev);
    return {
      category,
      nowRev,
      growth: prevRev > 0 ? nowRev / prevRev - 1 : 0,
      share: total ? nowRev / total : 0,
      margin: nowRev ? (nowRev - sum(now, (r) => r.cogs)) / nowRev : 0,
    };
  });
  const best = stats
    .filter((c) => c.growth >= p.growth.minGrowth && c.share >= p.growth.minShare && c.margin > 0)
    .sort((a, b) => b.growth - a.growth)[0];
  if (!best) return { status: "no_issue", reason: m("cov.growth.none") };

  const others = stats.filter((c) => c.category !== best.category);
  const othersGrowth = others.length ? sum(others, (c) => c.growth) / others.length : 0;
  const series = months.map((mo) => net(d.sales.filter((r) => r.productCategory === best.category && r.month === mo)));

  const finding: Finding = {
    key: `growth:${best.category}`,
    analyzer: "growth",
    subject: best.category,
    areas: ["sales", "marketing", "inventory"],
    kind: "growth",
    headline: cv(m("growth.headline", { category: best.category }), best.growth, "percent"),
    impact: { monthly: 0, low: 0, high: 0 },
    calculations: [
      {
        label: m("growth.calc", { category: best.category }),
        formula: m("growth.formula"),
        inputs: [
          cv(m("growth.in.now"), round(best.nowRev / 3), "money"),
          cv(m("growth.in.before"), round((best.nowRev / (1 + best.growth)) / 3), "money"),
        ],
        result: cv(m("growth.headline", { category: best.category }), best.growth, "percent"),
      },
      {
        label: m("growth.calc.compare"),
        formula: m("growth.formula.compare"),
        inputs: [cv(m("growth.in.share"), best.share, "percent"), cv(m("growth.in.margin"), best.margin, "percent")],
        result: cv(m("growth.out.others"), othersGrowth, "percent"),
      },
    ],
    chart: {
      title: m("growth.chart"),
      points: stats.map((c) => ({ label: m("raw", { text: c.category }), value: c.growth, unit: "percent", highlight: c.category === best.category })),
    },
    assumptions: [m("growth.assume.window")],
    limitations: [m("growth.limit.season"), m("growth.limit.noMoney")],
    confidence: scoreConfidence({ monthsOfHistory: months.length, completeness: 1, cv: coefficientOfVariation(series) }),
    risk: { level: "low", reason: m("growth.risk") },
    facts: {
      category: best.category,
      growth: q("Growth vs previous 3 months", best.growth, "percent"),
      share: q("Share of revenue", best.share, "percent"),
      margin: q("Gross margin", best.margin, "percent"),
      others_growth: q("Average growth of other categories", othersGrowth, "percent"),
      months: q("Months compared", 3, "count"),
    },
  };
  return { status: "finding", finding };
}

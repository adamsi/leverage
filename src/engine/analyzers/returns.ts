import type { Datasets, Finding } from "@/domain/types";
import type { IndustryProfile } from "../profiles";
import { cv, m, q, recentMonths, scoreConfidence, sum, uniqueSorted, coefficientOfVariation } from "../common";
import type { AnalyzerOutcome } from "./types";

/**
 * Returns (Customers × Operations × Sales). A product category returned far more often than the
 * rest points to a product, sizing or description problem. No money estimate, so it is never
 * double-counted with the ad-budget finding (which already counts returns per channel).
 */
export function analyzeReturns(d: Datasets, p: IndustryProfile): AnalyzerOutcome {
  if (d.sales.length === 0) return { status: "not_applicable", reason: m("cov.ops.needsSales") };
  const window = recentMonths(d.sales.map((r) => r.month));
  const rows = d.sales.filter((r) => window.includes(r.month));
  const rate = (rs: typeof rows) => {
    const gross = sum(rs, (r) => r.grossRevenue);
    return gross ? sum(rs, (r) => r.returnsAmount) / gross : 0;
  };
  const stats = uniqueSorted(rows.map((r) => r.productCategory)).map((category) => {
    const mine = rows.filter((r) => r.productCategory === category);
    return { category, rate: rate(mine), othersRate: rate(rows.filter((r) => r.productCategory !== category)), returned: sum(mine, (r) => r.returnedOrders) };
  });
  const worst = stats
    .filter((c) => c.rate >= p.returns.minRate && c.othersRate > 0 && c.rate / c.othersRate >= p.returns.ratio)
    .sort((a, b) => b.rate / b.othersRate - a.rate / a.othersRate)[0];
  if (!worst) return { status: "no_issue", reason: m("cov.returns.none") };

  const ratio = worst.rate / worst.othersRate;
  const months = uniqueSorted(d.sales.map((r) => r.month));
  const series = months.map((mo) => rate(d.sales.filter((r) => r.productCategory === worst.category && r.month === mo)));

  const finding: Finding = {
    key: `returns:${worst.category}`,
    analyzer: "returns",
    subject: worst.category,
    areas: ["customers", "operations", "sales"],
    kind: "customers",
    headline: cv(m("returns.headline", { category: worst.category }), worst.rate, "percent"),
    impact: { monthly: 0, low: 0, high: 0 },
    calculations: [
      {
        label: m("returns.calc", { category: worst.category }),
        formula: m("returns.formula"),
        inputs: [cv(m("returns.in.rate", { category: worst.category }), worst.rate, "percent"), cv(m("returns.in.others"), worst.othersRate, "percent")],
        result: cv(m("returns.out.ratio"), ratio, "ratio"),
      },
      {
        label: m("returns.calc.count"),
        formula: m("returns.formula.count"),
        inputs: [cv(m("returns.in.window"), window.length, "count")],
        result: cv(m("returns.out.count"), Math.round(worst.returned / window.length), "count"),
      },
    ],
    chart: {
      title: m("returns.chart"),
      points: stats.map((c) => ({ label: m("raw", { text: c.category }), value: c.rate, unit: "percent", highlight: c.category === worst.category })),
    },
    assumptions: [m("assume.window", { n: String(window.length) })],
    limitations: [m("returns.limit.cause"), m("returns.limit.noMoney")],
    confidence: scoreConfidence({ monthsOfHistory: months.length, completeness: 1, cv: coefficientOfVariation(series) }),
    risk: { level: "low", reason: m("returns.risk") },
    facts: {
      category: worst.category,
      return_rate: q("Return rate", worst.rate, "percent"),
      others_rate: q("Return rate of other categories", worst.othersRate, "percent"),
      ratio: q("Times higher than the rest", ratio, "ratio"),
      returned_per_month: q("Returned orders per month", Math.round(worst.returned / window.length), "count"),
    },
  };
  return { status: "finding", finding };
}

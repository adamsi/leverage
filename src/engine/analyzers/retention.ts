import type { Datasets, Finding } from "@/domain/types";
import type { IndustryProfile } from "../profiles";
import { cv, m, pct, q, round, scoreConfidence, sum, uniqueSorted, coefficientOfVariation } from "../common";
import type { AnalyzerOutcome } from "./types";

/**
 * Repeat customers (Customers × Sales). Share of orders from returning customers
 * (orders − new customers) in the last 3 months vs the 3 months before.
 */
export function analyzeRetention(d: Datasets, p: IndustryProfile): AnalyzerOutcome {
  const months = uniqueSorted(d.sales.map((r) => r.month));
  if (months.length < 6) return { status: "not_applicable", reason: m("cov.ret.needsHistory") };
  const recent = months.slice(-3);
  const before = months.slice(-6, -3);
  const share = (ms: string[]) => {
    const rows = d.sales.filter((r) => ms.includes(r.month));
    const orders = sum(rows, (r) => r.orders);
    return orders ? Math.max(0, orders - sum(rows, (r) => r.newCustomers)) / orders : 0;
  };
  const shareBefore = share(before);
  const shareNow = share(recent);
  const drop = shareBefore - shareNow;
  if (drop < p.retention.dropThreshold) return { status: "no_issue", reason: m("cov.ret.stable") };

  const rows = d.sales.filter((r) => recent.includes(r.month));
  const ordersPerMonth = round(sum(rows, (r) => r.orders) / 3);
  const netRevenue = sum(rows, (r) => r.grossRevenue - r.discounts - r.returnsAmount);
  const contribution = netRevenue - sum(rows, (r) => r.cogs + r.shippingCost - r.shippingCharged) - netRevenue * p.paymentFeeRate;
  const perOrder = sum(rows, (r) => r.orders) ? round(contribution / sum(rows, (r) => r.orders)) : 0;
  const lostOrders = round(drop * ordersPerMonth);
  const value = (share: number) => round(lostOrders * share * perOrder);
  const impact = { monthly: value(p.retention.winBack.base), low: value(p.retention.winBack.low), high: value(p.retention.winBack.high) };
  const series = months.map((mo) => share([mo]));

  const finding: Finding = {
    key: "retention:repeat_share",
    analyzer: "retention",
    subject: "repeat_share",
    areas: ["customers", "sales", "marketing"],
    kind: "customers",
    headline: cv(m("ret.headline"), drop, "percent"),
    impact,
    calculations: [
      {
        label: m("ret.calc.share"),
        formula: m("ret.formula.share"),
        inputs: [cv(m("ret.in.before"), shareBefore, "percent"), cv(m("ret.in.now"), shareNow, "percent")],
        result: cv(m("ret.headline"), drop, "percent"),
      },
      {
        label: m("ret.calc.lost"),
        formula: m("ret.formula.lost"),
        inputs: [cv(m("ret.headline"), drop, "percent"), cv(m("ret.in.orders"), ordersPerMonth, "count")],
        result: cv(m("ret.out.lost"), lostOrders, "count"),
      },
      {
        label: m("calc.total"),
        formula: m("ret.formula.total"),
        inputs: [
          cv(m("ret.out.lost"), lostOrders, "count"),
          cv(m("ret.in.winBack"), p.retention.winBack.base, "percent"),
          cv(m("ret.in.perOrder"), perOrder, "money"),
        ],
        result: cv(m("out.monthlyImpact"), impact.monthly, "money"),
      },
    ],
    chart: {
      title: m("ret.chart"),
      points: months.slice(-6).map((mo) => ({ label: m("raw", { text: mo }), value: share([mo]), unit: "percent", highlight: recent.includes(mo) })),
    },
    assumptions: [
      m("ret.assume.proxy"),
      m("ret.assume.winBack", { base: pct(p.retention.winBack.base), low: pct(p.retention.winBack.low), high: pct(p.retention.winBack.high) }),
    ],
    limitations: [m("ret.limit.newGrowth")],
    confidence: scoreConfidence({ monthsOfHistory: months.length, completeness: 1, cv: coefficientOfVariation(series) }),
    risk: { level: "low", reason: m("ret.risk") },
    facts: {
      share_before: q("Repeat share before", shareBefore, "percent"),
      share_now: q("Repeat share now", shareNow, "percent"),
      drop: q("Drop in points", drop, "percent"),
      lost_orders: q("Repeat orders lost per month", lostOrders, "count"),
      impact: q("Monthly impact", impact.monthly, "money"),
    },
  };
  return { status: "finding", finding };
}

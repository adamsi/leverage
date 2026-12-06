import type { Datasets, Finding } from "@/domain/types";
import type { IndustryProfile } from "../profiles";
import { coefficientOfVariation, cv, m, pct, q, recentMonths, round, scoreConfidence, sum, uniqueSorted } from "../common";
import type { AnalyzerOutcome } from "./types";

/**
 * Inventory and purchasing optimization (Inventory × Sales × Finance).
 * Overstock ties up cash and costs money to hold; stockouts lose sales on best sellers.
 */
export function analyzeInventory(d: Datasets, p: IndustryProfile): AnalyzerOutcome {
  if (!p.analyzers.includes("inventory"))
    return { status: "not_applicable", reason: m("cov.inv.notForProfile", { profile: m(`profile.${p.id}`) }) };
  if (d.inventory.length === 0) return { status: "not_applicable", reason: m("cov.inv.noData") };

  const window = recentMonths(d.inventory.map((r) => r.month));
  const latest = window.at(-1)!;
  const cfg = p.inventory;
  const skus = uniqueSorted(d.inventory.map((r) => r.sku));

  const rows = skus.flatMap((sku) => {
    const now = d.inventory.find((r) => r.sku === sku && r.month === latest);
    if (!now) return [];
    const recent = d.inventory.filter((r) => r.sku === sku && window.includes(r.month));
    const avgSold = sum(recent, (r) => r.unitsSold) / recent.length;
    const avgStockout = sum(recent, (r) => r.stockoutDays) / recent.length;
    const daily = avgSold / 30;
    const cover = daily > 0 ? now.onHandUnits / daily : Infinity;
    const target = (cfg.targetCoverDays + now.leadTimeDays) * daily;
    const excessUnits = Math.max(0, round(now.onHandUnits - target));
    const excessValue = excessUnits * now.unitCost;
    const dailyInStock = avgStockout < 30 ? avgSold / (30 - avgStockout) : 0;
    const lostMargin = round(avgStockout * dailyInStock * (now.unitPrice - now.unitCost));
    return [{ sku, category: now.category, cover, excessValue, avgStockout, lostMargin }];
  });

  const over = rows.filter((r) => r.excessValue > 0 && r.cover > cfg.targetCoverDays * 2);
  const short = rows.filter((r) => r.avgStockout >= cfg.stockoutDaysThreshold && r.lostMargin > 0);
  if (over.length === 0 && short.length === 0)
    return { status: "no_issue", reason: m("cov.inv.noIssue") };

  const excessValue = sum(over, (r) => r.excessValue);
  const holding = round((excessValue * cfg.holdingRateAnnual) / 12);
  const markdownMonthly = round((excessValue * cfg.markdownRate) / 12);
  const lost = sum(short, (r) => r.lostMargin);
  const recovered = (share: number) => round(lost * share);
  const impact = {
    monthly: holding + recovered(cfg.stockoutRecovery.base),
    low: Math.max(0, holding - markdownMonthly) + recovered(cfg.stockoutRecovery.low),
    high: holding + recovered(cfg.stockoutRecovery.high),
  };
  if (impact.monthly < p.minMonthlyImpact) return { status: "no_issue", reason: m("cov.inv.tooSmall") };

  const months = uniqueSorted(d.inventory.map((r) => r.month));
  const unitsSeries = months.map((m) => sum(d.inventory.filter((r) => r.month === m), (r) => r.unitsSold));
  const completeness = window.filter((m) => d.inventory.some((r) => r.month === m)).length / window.length;
  const holdingOf = (r: (typeof rows)[number]) => round((r.excessValue * cfg.holdingRateAnnual) / 12);
  const top = [
    ...[...over].sort((a, b) => b.excessValue - a.excessValue).slice(0, 4).map((r) => ({ label: m("inv.point.over", { sku: r.sku }), value: holdingOf(r), highlight: false })),
    ...[...short].sort((a, b) => b.lostMargin - a.lostMargin).slice(0, 3).map((r) => ({ label: m("inv.point.short", { sku: r.sku }), value: r.lostMargin, highlight: true })),
  ];

  const finding: Finding = {
    key: "inventory:portfolio",
    analyzer: "inventory",
    subject: "portfolio",
    areas: ["inventory", "sales", "finance"],
    kind: "operations",
    headline: cv(m("out.monthlyImpact"), impact.monthly, "money"),
    impact,
    calculations: [
      {
        label: m("inv.calc.excess"),
        formula: m("inv.formula.excess", { days: q("", cfg.targetCoverDays, "days") }),
        inputs: [cv(m("inv.in.over"), over.length, "count"), cv(m("inv.in.targetDays"), cfg.targetCoverDays, "days")],
        result: cv(m("inv.out.excess"), excessValue, "money"),
      },
      {
        label: m("inv.calc.holding"),
        formula: m("inv.formula.holding"),
        inputs: [cv(m("inv.out.excess"), excessValue, "money"), cv(m("inv.in.holdingRate"), cfg.holdingRateAnnual, "percent")],
        result: cv(m("inv.out.holding"), holding, "money"),
      },
      {
        label: m("inv.calc.lost"),
        formula: m("inv.formula.lost"),
        inputs: [cv(m("inv.in.short"), short.length, "count"), cv(m("inv.in.minDays"), cfg.stockoutDaysThreshold, "days")],
        result: cv(m("inv.out.lost"), lost, "money"),
      },
      {
        label: m("calc.total"),
        formula: m("inv.formula.total"),
        inputs: [
          cv(m("inv.out.holding"), holding, "money"),
          cv(m("inv.out.lost"), lost, "money"),
          cv(m("inv.in.recovery"), cfg.stockoutRecovery.base, "percent"),
        ],
        result: cv(m("out.monthlyImpact"), impact.monthly, "money"),
      },
    ],
    chart: {
      title: m("inv.chart"),
      points: top.map((t) => ({ ...t, unit: "money" as const })),
    },
    assumptions: [
      m("inv.assume.healthy", { days: q("", cfg.targetCoverDays, "days") }),
      m("inv.assume.holding", { rate: pct(cfg.holdingRateAnnual) }),
      m("inv.assume.recovery", { base: pct(cfg.stockoutRecovery.base), low: pct(cfg.stockoutRecovery.low), high: pct(cfg.stockoutRecovery.high) }),
      m("inv.assume.markdown", { rate: pct(cfg.markdownRate) }),
    ],
    limitations: [m("inv.limit.substitute"), m("inv.limit.cash")],
    confidence: scoreConfidence({ monthsOfHistory: months.length, completeness, cv: coefficientOfVariation(unitsSeries) }),
    risk: { level: "low", reason: m("inv.risk.low") },
    facts: {
      overstock_products: q("Products with too much stock", over.length, "count"),
      stockout_products: q("Best sellers running out", short.length, "count"),
      excess_value: q("Extra stock value", excessValue, "money"),
      holding_cost: q("Holding cost per month", holding, "money"),
      lost_profit: q("Lost profit per month", lost, "money"),
      target_days: q("Target days of stock", cfg.targetCoverDays, "days"),
      impact: q("Monthly impact", impact.monthly, "money"),
      impact_low: q("Low estimate", impact.low, "money"),
      impact_high: q("High estimate", impact.high, "money"),
    },
  };
  return { status: "finding", finding };
}

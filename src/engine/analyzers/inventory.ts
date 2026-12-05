import type { Datasets, Finding } from "@/domain/types";
import type { IndustryProfile } from "../profiles";
import { coefficientOfVariation, q, recentMonths, round, scoreConfidence, sum, uniqueSorted } from "../common";
import type { AnalyzerOutcome } from "./types";

/**
 * Inventory and purchasing optimization (Inventory × Sales × Finance).
 * Overstock ties up cash and costs money to hold; stockouts lose sales on best sellers.
 */
export function analyzeInventory(d: Datasets, p: IndustryProfile): AnalyzerOutcome {
  if (!p.analyzers.includes("inventory"))
    return { status: "not_applicable", reason: `Stock analysis is not used for ${p.label.toLowerCase()} businesses.` };
  if (d.inventory.length === 0) return { status: "not_applicable", reason: "No inventory data yet." };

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
    return { status: "no_issue", reason: "Stock levels match sales: no major overstock or stockouts." };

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
  if (impact.monthly < p.minMonthlyImpact) return { status: "no_issue", reason: "Stock issues are too small to act on." };

  const months = uniqueSorted(d.inventory.map((r) => r.month));
  const unitsSeries = months.map((m) => sum(d.inventory.filter((r) => r.month === m), (r) => r.unitsSold));
  const completeness = window.filter((m) => d.inventory.some((r) => r.month === m)).length / window.length;
  const holdingOf = (r: (typeof rows)[number]) => round((r.excessValue * cfg.holdingRateAnnual) / 12);
  const top = [
    ...[...over].sort((a, b) => b.excessValue - a.excessValue).slice(0, 4).map((r) => ({ label: `${r.sku} · too much stock`, value: holdingOf(r), highlight: false })),
    ...[...short].sort((a, b) => b.lostMargin - a.lostMargin).slice(0, 3).map((r) => ({ label: `${r.sku} · runs out`, value: r.lostMargin, highlight: true })),
  ];

  const finding: Finding = {
    key: "inventory:portfolio",
    analyzer: "inventory",
    subject: "portfolio",
    areas: ["Inventory", "Sales", "Finance"],
    impact,
    calculations: [
      {
        label: "Cash tied up in extra stock",
        formula: `stock above ${cfg.targetCoverDays} days of sales + supplier lead time, at unit cost`,
        inputs: [q("Products with too much stock", over.length, "count"), q("Target days of stock", cfg.targetCoverDays, "days")],
        result: q("Extra stock value", excessValue, "money"),
      },
      {
        label: "Monthly cost of holding the extra stock",
        formula: "extra stock value × yearly holding cost ÷ 12",
        inputs: [q("Extra stock value", excessValue, "money"), q("Yearly holding cost (storage, capital, shrink)", cfg.holdingRateAnnual, "percent")],
        result: q("Holding cost per month", holding, "money"),
      },
      {
        label: "Profit lost to stockouts per month",
        formula: "days out of stock × daily sales × profit per unit (per product)",
        inputs: [q("Best sellers running out", short.length, "count"), q("Minimum days out of stock per month", cfg.stockoutDaysThreshold, "days")],
        result: q("Lost profit per month", lost, "money"),
      },
      {
        label: "Estimated monthly impact",
        formula: "holding cost saved + lost profit × share recovered",
        inputs: [q("Holding cost per month", holding, "money"), q("Lost profit per month", lost, "money"), q("Share recovered", cfg.stockoutRecovery.base, "percent")],
        result: q("Monthly impact", impact.monthly, "money"),
      },
    ],
    chart: {
      title: "Monthly cost of the biggest stock problems (holding cost or lost profit)",
      points: top.map((t) => ({ ...t, unit: "money" as const })),
    },
    assumptions: [
      `Healthy stock is ${cfg.targetCoverDays} days of sales plus the supplier lead time.`,
      `Holding stock costs ${round(cfg.holdingRateAnnual * 100)}% of its value per year.`,
      `Better reordering recovers ${round(cfg.stockoutRecovery.base * 100)}% of sales lost to stockouts (range ${round(cfg.stockoutRecovery.low * 100)}–${round(cfg.stockoutRecovery.high * 100)}%).`,
      `The low estimate also subtracts clearance discounts of ${round(cfg.markdownRate * 100)}% on extra stock, spread over 12 months.`,
    ],
    limitations: [
      "Lost sales are estimated from days out of stock. Some customers may have bought a different product instead.",
      "Selling down the extra stock also frees cash once. That one-time cash is not counted in the monthly figure.",
    ],
    confidence: scoreConfidence({ monthsOfHistory: months.length, completeness, cv: coefficientOfVariation(unitsSeries) }),
    risk: { level: "low", reason: "Reordering changes are easy to reverse and don't affect customers directly." },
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

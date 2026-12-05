import type { Datasets, Finding } from "@/domain/types";
import type { IndustryProfile } from "../profiles";
import { coefficientOfVariation, q, recentMonths, round, scoreConfidence, sum, uniqueSorted } from "../common";
import type { AnalyzerOutcome } from "./types";

/**
 * Ad budget optimization (Marketing × Sales × Customers × Finance).
 * Judges each paid channel on contribution AFTER product cost, returns, discounts,
 * shipping, payment fees and ad spend, not on ROAS alone.
 */
export function analyzeAdSpend(d: Datasets, p: IndustryProfile): AnalyzerOutcome {
  if (d.marketing.length === 0 || d.sales.length === 0)
    return { status: "not_applicable", reason: "Needs both marketing spend and sales data." };

  const window = recentMonths(d.marketing.map((r) => r.month));
  const n = window.length;
  const channels = uniqueSorted(d.marketing.filter((r) => r.spend > 0).map((r) => r.channel));

  const stats = channels.map((channel) => {
    const m = d.marketing.filter((r) => r.channel === channel && window.includes(r.month));
    const s = d.sales.filter((r) => r.channel === channel && window.includes(r.month));
    const spend = sum(m, (r) => r.spend) / n;
    const gross = sum(s, (r) => r.grossRevenue) / n;
    const discounts = sum(s, (r) => r.discounts) / n;
    const returns = sum(s, (r) => r.returnsAmount) / n;
    const netRevenue = gross - discounts - returns;
    const cogs = sum(s, (r) => r.cogs) / n;
    const shipping = sum(s, (r) => r.shippingCost - r.shippingCharged) / n;
    const fees = netRevenue * p.paymentFeeRate;
    const beforeAds = netRevenue - cogs - shipping - fees;
    return {
      channel,
      hasSales: s.length > 0,
      spend: round(spend),
      gross: round(gross),
      netRevenue: round(netRevenue),
      cogs: round(cogs),
      shipping: round(shipping),
      fees: round(fees),
      beforeAds: round(beforeAds),
      afterAds: round(beforeAds - spend),
      roas: spend > 0 ? gross / spend : 0,
      returnRate: gross > 0 ? returns / gross : 0,
    };
  });

  const losing = stats.filter((c) => c.hasSales && c.afterAds < 0).sort((a, b) => a.afterAds - b.afterAds);
  if (losing.length === 0) return { status: "no_issue", reason: "Every paid channel earns more than it costs after all costs." };
  const L = losing[0];
  const winners = stats.filter((c) => c.hasSales && c.afterAds > 0).sort((a, b) => b.beforeAds / b.spend - a.beforeAds / a.spend);
  const B = winners[0];

  const spendCut = round(L.spend * p.ad.reallocationShare);
  // Per-$1 figures are shown in cents, so the maths uses the same rounded values the user sees.
  const lossPerDollar = round((-L.afterAds / L.spend) * 100);
  const gainFromCut = round((spendCut * lossPerDollar) / 100);
  const moved = B ? Math.min(spendCut, round(B.spend * p.ad.maxScaleUp)) : 0;
  const returnPerDollarB = B ? round((B.beforeAds / B.spend) * 100) : 0;
  const gainFromMove = (e: number) => round(moved * Math.max(0, (e * returnPerDollarB) / 100 - 1));
  const impact = {
    monthly: gainFromCut + gainFromMove(p.ad.efficiency.base),
    low: gainFromCut + gainFromMove(p.ad.efficiency.low),
    high: gainFromCut + gainFromMove(p.ad.efficiency.high),
  };
  if (impact.monthly < p.minMonthlyImpact)
    return { status: "no_issue", reason: "Paid channel losses are too small to act on." };

  const history = uniqueSorted(d.marketing.filter((r) => r.channel === L.channel).map((r) => r.month));
  const completeness =
    window.filter((m) => d.sales.some((r) => r.channel === L.channel && r.month === m)).length / window.length;
  const spendSeries = history.map((m) => sum(d.marketing.filter((r) => r.channel === L.channel && r.month === m), (r) => r.spend));
  const totalSpend = sum(stats, (c) => c.spend);

  const finding: Finding = {
    key: `ad_spend:${L.channel}`,
    analyzer: "ad_spend",
    subject: L.channel,
    areas: ["Marketing", "Sales", "Customers", "Finance"],
    impact,
    calculations: [
      {
        label: `${L.channel}: profit after all costs (per month)`,
        formula: "net revenue − product cost − shipping − payment fees − ad spend",
        inputs: [
          q("Net revenue (after discounts and returns)", L.netRevenue, "money"),
          q("Product cost", L.cogs, "money"),
          q("Shipping not paid by customers", L.shipping, "money"),
          q("Payment fees", L.fees, "money"),
          q("Ad spend", L.spend, "money"),
        ],
        result: q("Profit after all costs", L.afterAds, "money"),
      },
      {
        label: "Money lost per $1 of ad spend",
        formula: "−(profit after all costs) ÷ ad spend",
        inputs: [q("Profit after all costs", L.afterAds, "money"), q("Ad spend", L.spend, "money")],
        result: q("Loss per $1 spent", lossPerDollar, "money"),
      },
      {
        label: "Loss removed by cutting part of the budget",
        formula: "ad spend × share cut × loss per $1",
        inputs: [q("Ad spend", L.spend, "money"), q("Share of budget cut", p.ad.reallocationShare, "percent"), q("Loss per $1 spent", lossPerDollar, "money")],
        result: q("Loss removed", gainFromCut, "money"),
      },
      ...(B
        ? [
            {
              label: `Extra profit from moving budget to ${B.channel}`,
              formula: `budget moved × (efficiency × ${B.channel} return per $1 − 1)`,
              inputs: [
                q(`Budget moved (capped at ${B.channel}'s current spend)`, moved, "money"),
                q("Efficiency on new spend (diminishing returns)", p.ad.efficiency.base, "percent"),
                q(`${B.channel} profit before ads per $1`, returnPerDollarB, "money"),
              ],
              result: q("Extra profit", gainFromMove(p.ad.efficiency.base), "money"),
            },
          ]
        : []),
      {
        label: "Estimated monthly impact",
        formula: "loss removed + extra profit",
        inputs: [q("Loss removed", gainFromCut, "money"), q("Extra profit", gainFromMove(p.ad.efficiency.base), "money")],
        result: q("Monthly impact", impact.monthly, "money"),
      },
    ],
    chart: {
      title: "Profit after all costs, per channel per month",
      points: stats.map((c) => ({ label: c.channel, value: c.afterAds, unit: "money", highlight: c.channel === L.channel })),
    },
    assumptions: [
      `Results scale in a straight line when ${L.channel} spend is cut by ${round(p.ad.reallocationShare * 100)}%.`,
      B
        ? `New money in ${B.channel} earns only ${round(p.ad.efficiency.base * 100)}% of today's return (range ${round(p.ad.efficiency.low * 100)}–${round(p.ad.efficiency.high * 100)}%), and its budget grows by at most ${round(p.ad.maxScaleUp * 100)}%.`
        : "No channel has room to absorb the moved budget, so it is simply saved.",
      `Payment fees are ${(p.paymentFeeRate * 100).toFixed(1)}% of net revenue.`,
      `Based on the average of the last ${n} months.`,
    ],
    limitations: [
      "Sales are credited to the channel recorded on the order (last-click). Channels that start journeys may be under-credited.",
      "Customers who come back later to buy again are not counted toward the channel that first brought them.",
    ],
    confidence: scoreConfidence({ monthsOfHistory: history.length, completeness, cv: coefficientOfVariation(spendSeries) }),
    risk:
      spendCut > totalSpend * 0.3
        ? { level: "high", reason: "The change moves more than 30% of all ad spend at once. Shift it in stages." }
        : { level: "medium", reason: "Cutting spend can lower new-customer volume. Shift the budget in steps and watch weekly results." },
    facts: {
      channel: L.channel,
      better_channel: B?.channel ?? "none",
      roas: q("ROAS", L.roas, "ratio"),
      return_rate: q("Return rate", L.returnRate, "percent"),
      monthly_spend: q("Monthly spend", L.spend, "money"),
      monthly_loss: q("Monthly loss after all costs", -L.afterAds, "money"),
      spend_cut: q("Spend cut", spendCut, "money"),
      impact: q("Monthly impact", impact.monthly, "money"),
      impact_low: q("Low estimate", impact.low, "money"),
      impact_high: q("High estimate", impact.high, "money"),
      months: q("Months analyzed", n, "count"),
    },
  };
  return { status: "finding", finding };
}

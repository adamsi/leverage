import type { Datasets, Finding } from "@/domain/types";
import type { IndustryProfile } from "../profiles";
import { coefficientOfVariation, cv, m, money, pct, q, recentMonths, round, scoreConfidence, sum, uniqueSorted } from "../common";
import type { AnalyzerOutcome } from "./types";

/**
 * Ad budget optimization (Marketing × Sales × Customers × Finance).
 * Judges each paid channel on contribution AFTER product cost, returns, discounts,
 * shipping, payment fees and ad spend, not on ROAS alone.
 */
export function analyzeAdSpend(d: Datasets, p: IndustryProfile): AnalyzerOutcome {
  if (d.marketing.length === 0 || d.sales.length === 0)
    return { status: "not_applicable", reason: m("cov.ad.needsData") };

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
  if (losing.length === 0) return { status: "no_issue", reason: m("cov.ad.noLosers") };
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
    return { status: "no_issue", reason: m("cov.ad.tooSmall") };

  const history = uniqueSorted(d.marketing.filter((r) => r.channel === L.channel).map((r) => r.month));
  const completeness =
    window.filter((m) => d.sales.some((r) => r.channel === L.channel && r.month === m)).length / window.length;
  const spendSeries = history.map((m) => sum(d.marketing.filter((r) => r.channel === L.channel && r.month === m), (r) => r.spend));
  const totalSpend = sum(stats, (c) => c.spend);

  const one = money(100); // "$1" / "₪1" in the org currency
  const ch = L.channel;
  const extra = gainFromMove(p.ad.efficiency.base);
  const finding: Finding = {
    key: `ad_spend:${ch}`,
    analyzer: "ad_spend",
    subject: ch,
    areas: ["marketing", "sales", "customers", "finance"],
    kind: "money",
    headline: cv(m("out.monthlyImpact"), impact.monthly, "money"),
    impact,
    calculations: [
      {
        label: m("ad.calc.profit", { channel: ch }),
        formula: m("ad.formula.profit"),
        inputs: [
          cv(m("in.netRevenue"), L.netRevenue, "money"),
          cv(m("in.cogs"), L.cogs, "money"),
          cv(m("in.shipping"), L.shipping, "money"),
          cv(m("in.fees"), L.fees, "money"),
          cv(m("in.spend"), L.spend, "money"),
        ],
        result: cv(m("ad.out.profit"), L.afterAds, "money"),
      },
      {
        label: m("ad.calc.lossPerOne", { one }),
        formula: m("ad.formula.lossPerOne"),
        inputs: [cv(m("ad.out.profit"), L.afterAds, "money"), cv(m("in.spend"), L.spend, "money")],
        result: cv(m("ad.out.lossPerOne", { one }), lossPerDollar, "money"),
      },
      {
        label: m("ad.calc.cut"),
        formula: m("ad.formula.cut", { one }),
        inputs: [
          cv(m("in.spend"), L.spend, "money"),
          cv(m("ad.in.shareCut"), p.ad.reallocationShare, "percent"),
          cv(m("ad.out.lossPerOne", { one }), lossPerDollar, "money"),
        ],
        result: cv(m("ad.out.lossRemoved"), gainFromCut, "money"),
      },
      ...(B
        ? [
            {
              label: m("ad.calc.move", { channel: B.channel }),
              formula: m("ad.formula.move", { channel: B.channel, one }),
              inputs: [
                cv(m("ad.in.moved", { channel: B.channel }), moved, "money"),
                cv(m("ad.in.efficiency"), p.ad.efficiency.base, "percent"),
                cv(m("ad.in.returnPerOne", { channel: B.channel, one }), returnPerDollarB, "money"),
              ],
              result: cv(m("ad.out.extraProfit"), extra, "money"),
            },
          ]
        : []),
      {
        label: m("calc.total"),
        formula: m("ad.formula.total"),
        inputs: [cv(m("ad.out.lossRemoved"), gainFromCut, "money"), cv(m("ad.out.extraProfit"), extra, "money")],
        result: cv(m("out.monthlyImpact"), impact.monthly, "money"),
      },
    ],
    chart: {
      title: m("ad.chart"),
      points: stats.map((c) => ({ label: m("raw", { text: c.channel }), value: c.afterAds, unit: "money", highlight: c.channel === ch })),
    },
    assumptions: [
      m("ad.assume.linear", { channel: ch, share: pct(p.ad.reallocationShare) }),
      B
        ? m("ad.assume.move", {
            channel: B.channel,
            eff: pct(p.ad.efficiency.base),
            low: pct(p.ad.efficiency.low),
            high: pct(p.ad.efficiency.high),
            scale: pct(p.ad.maxScaleUp),
          })
        : m("ad.assume.noMove"),
      m("ad.assume.fees", { rate: pct(p.paymentFeeRate) }),
      m("assume.window", { n: String(n) }),
    ],
    limitations: [m("ad.limit.lastClick"), m("ad.limit.repeat")],
    confidence: scoreConfidence({ monthsOfHistory: history.length, completeness, cv: coefficientOfVariation(spendSeries) }),
    risk: spendCut > totalSpend * 0.3 ? { level: "high", reason: m("ad.risk.high") } : { level: "medium", reason: m("ad.risk.medium") },
    facts: {
      channel: ch,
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

import type { Datasets, Finding, SalesFact } from "@/domain/types";
import type { IndustryProfile } from "../profiles";
import { coefficientOfVariation, cv, m, money, pct, q, recentMonths, round, scoreConfidence, sum, uniqueSorted } from "../common";
import type { AnalyzerOutcome } from "./types";

/**
 * Operational and customer cost reduction (Finance × Sales × Operations × Customers).
 * Finds order types that cost more to serve than they earn (shipping, handling, fees, returns).
 */
export function analyzeOpsCost(d: Datasets, p: IndustryProfile): AnalyzerOutcome {
  if (d.sales.length === 0) return { status: "not_applicable", reason: m("cov.ops.needsSales") };
  const window = recentMonths(d.sales.map((r) => r.month));
  const n = window.length;
  const cfg = p.ops;

  const group = (size: SalesFact["orderSize"]) => {
    const rows = d.sales.filter((r) => r.orderSize === size && window.includes(r.month));
    const orders = sum(rows, (r) => r.orders) / n;
    const netRevenue = sum(rows, (r) => r.grossRevenue - r.discounts - r.returnsAmount) / n;
    const cogs = sum(rows, (r) => r.cogs) / n;
    const shipping = sum(rows, (r) => r.shippingCost - r.shippingCharged) / n;
    const fees = netRevenue * p.paymentFeeRate;
    const handling = orders * cfg.handlingCostPerOrder;
    const contribution = netRevenue - cogs - shipping - fees - handling;
    return {
      orders: round(orders),
      netRevenue: round(netRevenue),
      cogs: round(cogs),
      shipping: round(shipping),
      fees: round(fees),
      handling: round(handling),
      contribution: round(contribution),
      margin: netRevenue > 0 ? contribution / netRevenue : 0,
      perOrder: orders > 0 ? round(contribution / orders) : 0,
    };
  };
  const segment = m(`seg.small.${p.id}`);
  const others = m(`seg.others.${p.id}`);
  const one = m(`seg.one.${p.id}`);
  const small = group("small");
  const regular = group("regular");
  if (small.orders === 0) return { status: "no_issue", reason: m("cov.ops.noSmall", { segment }) };
  if (regular.margin - small.margin < cfg.marginGapThreshold)
    return { status: "no_issue", reason: m("cov.ops.sameMargin", { segment, others }) };

  const lever = (loss: number) => {
    const kept = small.orders * (1 - loss);
    const lostOrders = small.orders * loss;
    return round(kept * cfg.smallOrderFee - lostOrders * small.perOrder);
  };
  const impact = { monthly: lever(cfg.volumeLoss.base), low: lever(cfg.volumeLoss.low), high: lever(cfg.volumeLoss.high) };
  if (impact.monthly < p.minMonthlyImpact) return { status: "no_issue", reason: m("cov.ops.tooSmall") };

  const months = uniqueSorted(d.sales.map((r) => r.month));
  const series = months.map((m) => sum(d.sales.filter((r) => r.month === m && r.orderSize === "small"), (r) => r.orders));
  const completeness = window.filter((m) => d.sales.some((r) => r.month === m && r.orderSize === "small")).length / n;
  const kept = round(small.orders * (1 - cfg.volumeLoss.base));
  const lostOrders = small.orders - kept;
  const perOrder = (v: number) => (small.orders ? round(v / small.orders) : 0);

  const finding: Finding = {
    key: "ops_cost:small_orders",
    analyzer: "ops_cost",
    subject: "small_orders",
    areas: ["operations", "finance", "sales", "customers"],
    kind: "money",
    headline: cv(m("out.monthlyImpact"), impact.monthly, "money"),
    impact,
    calculations: [
      {
        label: m("ops.calc.profit", { segment }),
        formula: m("ops.formula.profit"),
        inputs: [
          cv(m(`seg.count.${p.id}`), small.orders, "count"),
          cv(m("ops.in.netRevenue"), small.netRevenue, "money"),
          cv(m("in.cogs"), small.cogs, "money"),
          cv(m("in.shipping"), small.shipping, "money"),
          cv(m("in.fees"), small.fees, "money"),
          cv(m("ops.in.handling", { rate: money(cfg.handlingCostPerOrder) }), small.handling, "money"),
        ],
        result: cv(m("ops.out.profit"), small.contribution, "money"),
      },
      {
        label: m("ops.calc.gap"),
        formula: m("ops.formula.gap", { segment, others }),
        inputs: [cv(m("ops.in.margin", { group: others }), regular.margin, "percent"), cv(m("ops.in.margin", { group: segment }), small.margin, "percent")],
        result: cv(m("ops.out.gap"), regular.margin - small.margin, "percent"),
      },
      {
        label: m("ops.calc.fee", { fee: m(`fee.${p.id}`) }),
        formula: m("ops.formula.fee"),
        inputs: [
          cv(m("ops.in.kept"), kept, "count"),
          cv(m("ops.in.fee"), cfg.smallOrderFee, "money"),
          cv(m("ops.in.lost", { pct: pct(cfg.volumeLoss.base) }), lostOrders, "count"),
          cv(m("ops.in.profitPerOne", { one }), small.perOrder, "money"),
        ],
        result: cv(m("out.monthlyImpact"), impact.monthly, "money"),
      },
    ],
    chart: {
      title: m("ops.chart", { one }),
      points: [
        { label: m("ops.point.cogs"), value: perOrder(small.cogs), unit: "money" },
        { label: m("ops.point.shipping"), value: perOrder(small.shipping), unit: "money", highlight: small.shipping > 0 },
        { label: m("ops.point.handling"), value: perOrder(small.handling), unit: "money", highlight: true },
        { label: m("ops.point.fees"), value: perOrder(small.fees), unit: "money" },
        { label: m("ops.point.left"), value: small.perOrder, unit: "money" },
      ],
    },
    assumptions: [
      m("ops.assume.handling", { rate: money(cfg.handlingCostPerOrder), one }),
      m("ops.assume.loss", { pct: pct(cfg.volumeLoss.base), segment, low: pct(cfg.volumeLoss.high), high: pct(cfg.volumeLoss.low) }),
      m("assume.window", { n: String(n) }),
    ],
    limitations: [m("ops.limit.future", { segment }), m("ops.limit.standard")],
    confidence: scoreConfidence({ monthsOfHistory: months.length, completeness, cv: coefficientOfVariation(series) }),
    risk: { level: "medium", reason: m("ops.risk.medium") },
    facts: {
      segment,
      proposed_fee_name: m(`fee.${p.id}`),
      small_orders: q("Small orders per month", small.orders, "count"),
      small_margin: q("Small margin", small.margin, "percent"),
      regular_margin: q("Regular margin", regular.margin, "percent"),
      profit_per_small: q("Profit per small order", small.perOrder, "money"),
      proposed_fee: q("Proposed new fee (not charged today)", cfg.smallOrderFee, "money"),
      impact: q("Monthly impact", impact.monthly, "money"),
      impact_low: q("Low estimate", impact.low, "money"),
      impact_high: q("High estimate", impact.high, "money"),
    },
  };
  return { status: "finding", finding };
}


import type { Datasets, Finding, SalesFact } from "@/domain/types";
import type { IndustryProfile } from "../profiles";
import { coefficientOfVariation, q, recentMonths, round, scoreConfidence, sum, uniqueSorted } from "../common";
import type { AnalyzerOutcome } from "./types";

/**
 * Operational and customer cost reduction (Finance × Sales × Operations × Customers).
 * Finds order types that cost more to serve than they earn (shipping, handling, fees, returns).
 */
export function analyzeOpsCost(d: Datasets, p: IndustryProfile): AnalyzerOutcome {
  if (d.sales.length === 0) return { status: "not_applicable", reason: "Needs sales data." };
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
  const small = group("small");
  const regular = group("regular");
  if (small.orders === 0) return { status: "no_issue", reason: `No ${cfg.smallLabel} found.` };
  if (regular.margin - small.margin < cfg.marginGapThreshold)
    return { status: "no_issue", reason: `${cap(cfg.smallLabel)} earn about the same margin as other ${p.orderNoun}s.` };

  const lever = (loss: number) => {
    const kept = small.orders * (1 - loss);
    const lostOrders = small.orders * loss;
    return round(kept * cfg.smallOrderFee - lostOrders * small.perOrder);
  };
  const impact = { monthly: lever(cfg.volumeLoss.base), low: lever(cfg.volumeLoss.low), high: lever(cfg.volumeLoss.high) };
  if (impact.monthly < p.minMonthlyImpact) return { status: "no_issue", reason: "Cost-to-serve gaps are too small to act on." };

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
    areas: ["Operations", "Finance", "Sales", "Customers"],
    impact,
    calculations: [
      {
        label: `Profit from ${cfg.smallLabel} per month`,
        formula: "net revenue − product cost − shipping − payment fees − handling",
        inputs: [
          q(`${cap(p.orderNoun)}s per month`, small.orders, "count"),
          q("Net revenue", small.netRevenue, "money"),
          q("Product cost", small.cogs, "money"),
          q("Shipping not paid by customers", small.shipping, "money"),
          q("Payment fees", small.fees, "money"),
          q(`Handling (${(cfg.handlingCostPerOrder / 100).toFixed(2)} per ${p.orderNoun})`, small.handling, "money"),
        ],
        result: q("Profit", small.contribution, "money"),
      },
      {
        label: "Margin gap",
        formula: `margin on other ${p.orderNoun}s − margin on ${cfg.smallLabel}`,
        inputs: [q(`Margin on other ${p.orderNoun}s`, regular.margin, "percent"), q(`Margin on ${cfg.smallLabel}`, small.margin, "percent")],
        result: q("Gap", regular.margin - small.margin, "percent"),
      },
      {
        label: `Add a ${cfg.feeLabel}`,
        formula: `${p.orderNoun}s kept × fee − ${p.orderNoun}s lost × profit per ${p.orderNoun}`,
        inputs: [
          q(`${cap(p.orderNoun)}s kept`, kept, "count"),
          q("Fee", cfg.smallOrderFee, "money"),
          q(`${cap(p.orderNoun)}s lost (${round(cfg.volumeLoss.base * 100)}%)`, lostOrders, "count"),
          q(`Profit per small ${p.orderNoun}`, small.perOrder, "money"),
        ],
        result: q("Monthly impact", impact.monthly, "money"),
      },
    ],
    chart: {
      title: `Cost to serve one small ${p.orderNoun}`,
      points: [
        { label: "Product cost", value: perOrder(small.cogs), unit: "money" },
        { label: "Shipping", value: perOrder(small.shipping), unit: "money", highlight: small.shipping > 0 },
        { label: "Handling", value: perOrder(small.handling), unit: "money", highlight: true },
        { label: "Payment fees", value: perOrder(small.fees), unit: "money" },
        { label: "Profit left", value: small.perOrder, unit: "money" },
      ],
    },
    assumptions: [
      `Handling costs ${(cfg.handlingCostPerOrder / 100).toFixed(2)} per ${p.orderNoun} (picking, packing or admin time).`,
      `${round(cfg.volumeLoss.base * 100)}% of small ${p.orderNoun}s are lost after the fee (range ${round(cfg.volumeLoss.high * 100)}–${round(cfg.volumeLoss.low * 100)}%).`,
      `Based on the average of the last ${n} months.`,
    ],
    limitations: [
      `Some customers who start with a small ${p.orderNoun} go on to bigger ones later; that future value is not counted.`,
      "Handling cost is a standard rate, not measured from your own operations.",
    ],
    confidence: scoreConfidence({ monthsOfHistory: months.length, completeness, cv: coefficientOfVariation(series) }),
    risk: { level: "medium", reason: "Customers may see a new fee as a price rise. Test it on part of your traffic first." },
    facts: {
      segment: cfg.smallLabel,
      proposed_fee_name: cfg.feeLabel,
      small_orders: q(`Small ${p.orderNoun}s per month`, small.orders, "count"),
      small_margin: q("Small margin", small.margin, "percent"),
      regular_margin: q("Regular margin", regular.margin, "percent"),
      profit_per_small: q(`Profit per small ${p.orderNoun}`, small.perOrder, "money"),
      proposed_fee: q("Proposed new fee (not charged today)", cfg.smallOrderFee, "money"),
      impact: q("Monthly impact", impact.monthly, "money"),
      impact_low: q("Low estimate", impact.low, "money"),
      impact_high: q("High estimate", impact.high, "money"),
    },
  };
  return { status: "finding", finding };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

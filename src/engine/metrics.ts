import type { Datasets, MonthMetrics, OverviewMetrics } from "@/domain/types";
import { sum, uniqueSorted } from "./common";

/**
 * Operating profit = net revenue − product cost − net shipping − marketing spend − operating expenses.
 * Net revenue = gross revenue − discounts − returns.
 */
export function computeMetrics(d: Datasets): OverviewMetrics {
  const months = uniqueSorted([...d.sales.map((r) => r.month), ...d.finance.map((r) => r.month)]).slice(-12);
  const trend: MonthMetrics[] = months.map((month) => {
    const s = d.sales.filter((r) => r.month === month);
    const netRevenue = sum(s, (r) => r.grossRevenue - r.discounts - r.returnsAmount);
    const grossProfit = netRevenue - sum(s, (r) => r.cogs);
    const shipping = sum(s, (r) => r.shippingCost - r.shippingCharged);
    const marketing = sum(d.marketing.filter((r) => r.month === month), (r) => r.spend);
    const opex = sum(d.finance.filter((r) => r.month === month), (r) => r.amount);
    return { month, netRevenue, grossProfit, operatingProfit: grossProfit - shipping - marketing - opex };
  });
  const last = trend.at(-1);
  const prev = trend.at(-2);
  const margin = (m?: MonthMetrics) => (m && m.netRevenue ? m.operatingProfit / m.netRevenue : 0);
  return {
    month: last?.month ?? null,
    revenue: last?.netRevenue ?? 0,
    operatingProfit: last?.operatingProfit ?? 0,
    margin: margin(last),
    previous: prev ? { revenue: prev.netRevenue, operatingProfit: prev.operatingProfit, margin: margin(prev) } : null,
    trend,
  };
}

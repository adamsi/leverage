import type { Finding, Narrative, Quantity } from "@/domain/types";
import { formatQuantity } from "@/domain/money";

/** Deterministic explanations built only from the finding's facts. Used when AI is off or fails. */
export function templateNarrative(f: Finding, currency: string): Narrative {
  const s = (k: string) => String(f.facts[k] ?? "");
  const v = (k: string) => formatQuantity(f.facts[k] as Quantity, currency);
  switch (f.analyzer) {
    case "ad_spend":
      return {
        title: `Rebalance ${s("channel")} ad spend`,
        problem: `${s("channel")} looks healthy at a ${v("roas")} return on ad spend, but after returns, discounts, product cost and shipping it loses ${v("monthly_loss")} a month.`,
        rootCause: `${v("return_rate")} of ${s("channel")} revenue comes back as returns, and discounts are heavier than on other channels. ROAS counts the sale, not what is left after it.`,
        recommendedAction:
          s("better_channel") !== "none"
            ? `Cut ${s("channel")} spend by ${v("spend_cut")} a month in steps and move part of it to ${s("better_channel")}, which earns money after all costs.`
            : `Cut ${s("channel")} spend by ${v("spend_cut")} a month in steps while watching new-customer volume.`,
      };
    case "inventory":
      return {
        title: "Free cash from overstock and stop best-seller stockouts",
        problem: `${v("overstock_products")} products hold ${v("excess_value")} more stock than sales need, while ${v("stockout_products")} best sellers keep running out.`,
        rootCause: `Reorders follow habit rather than sales speed: slow products are restocked as often as fast ones, so cash sits on shelves while popular items sell out.`,
        recommendedAction: `Pause reorders on overstocked products and set reorder points on best sellers to cover ${v("target_days")} of sales plus supplier lead time.`,
      };
    case "ops_cost":
      return {
        title: `Make ${s("segment")} pay their way`,
        problem: `${cap(s("segment"))} earn a ${v("small_margin")} margin versus ${v("regular_margin")} on everything else. Each one leaves ${v("profit_per_small")} after costs.`,
        rootCause: "Shipping, handling and payment fees cost about the same for a small order as a large one, so they eat most of a small order's profit.",
        recommendedAction: `Add a ${s("proposed_fee_name")} of ${v("proposed_fee")}, or a minimum order value, and test it on part of your traffic first.`,
      };
  }
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

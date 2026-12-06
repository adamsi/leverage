/** Shared domain types. Money is always integer cents. Months are "YYYY-MM". */

export type Cents = number;
export type Category = "sales" | "marketing" | "inventory" | "finance";
export const CATEGORIES: Category[] = ["sales", "marketing", "inventory", "finance"];
export const CATEGORY_INFO: Record<Category, { label: string; hint: string }> = {
  sales: { label: "Sales", hint: "Orders and revenue by month and channel" },
  marketing: { label: "Marketing", hint: "Ad spend by month and channel" },
  inventory: { label: "Inventory", hint: "Stock on hand and units sold per product" },
  finance: { label: "Finance", hint: "Operating expenses by month" },
};

export type DataMode = "simulated" | "real";
export type Level = "low" | "medium" | "high";
export type Area = "sales" | "marketing" | "inventory" | "finance" | "operations" | "customers";
export type AnalyzerId = "ad_spend" | "inventory" | "ops_cost" | "retention" | "growth" | "returns";
/** What kind of opportunity it is. Money impact is optional for non-money kinds. */
export type OpportunityKind = "money" | "growth" | "customers" | "operations";
export type OpportunityStatus = "new" | "accepted" | "rejected" | "implemented";

export interface SalesFact {
  month: string;
  channel: string;
  productCategory: string;
  orderSize: "small" | "regular";
  orders: number;
  grossRevenue: Cents;
  discounts: Cents;
  returnsAmount: Cents;
  returnedOrders: number;
  cogs: Cents;
  shippingCost: Cents;
  shippingCharged: Cents;
  newCustomers: number;
}

export interface MarketingFact {
  month: string;
  channel: string;
  spend: Cents;
  clicks: number;
  attributedOrders: number;
  attributedRevenue: Cents;
  newCustomers: number;
}

export interface InventoryFact {
  month: string;
  sku: string;
  category: string;
  onHandUnits: number;
  unitCost: Cents;
  unitPrice: Cents;
  unitsSold: number;
  stockoutDays: number;
  purchasedUnits: number;
  leadTimeDays: number;
}

export interface FinanceFact {
  month: string;
  category: string;
  amount: Cents;
  behavior: "fixed" | "variable";
}

export interface Datasets {
  sales: SalesFact[];
  marketing: MarketingFact[];
  inventory: InventoryFact[];
  finance: FinanceFact[];
}

export type Unit = "money" | "percent" | "count" | "days" | "ratio";
export interface Quantity {
  name: string;
  value: number; // money in cents, percent as a fraction (0.25 = 25%)
  unit: Unit;
}

/**
 * Language-neutral text from the engine: a message key (see src/engine/messages.ts) plus
 * parameters. Rendered per locale at display time, so stored findings work in every language.
 * A Quantity param is formatted with the org currency; a Msg param is rendered recursively.
 */
export interface Msg {
  key: string;
  params?: Record<string, string | number | Quantity | Msg>;
}
export interface CalcValue {
  label: Msg;
  value: number;
  unit: Unit;
}
export interface Calculation {
  label: Msg;
  formula: Msg;
  inputs: CalcValue[];
  result: CalcValue;
}
export interface DataPoint {
  label: Msg;
  value: number;
  unit: Unit;
  highlight?: boolean;
}

export interface Finding {
  key: string; // analyzer:subject
  analyzer: AnalyzerId;
  subject: string;
  areas: Area[];
  kind: OpportunityKind;
  /** The main result in its own unit (money per month, % growth, points, rate). Shown first on cards. */
  headline: CalcValue;
  /** Money estimate per month; all zero when it can't be calculated honestly. */
  impact: { monthly: Cents; low: Cents; high: Cents };
  calculations: Calculation[];
  chart: { title: Msg; points: DataPoint[] };
  assumptions: Msg[];
  limitations: Msg[];
  confidence: { score: number; level: Level; drivers: Msg[] };
  risk: { level: Level; reason: Msg };
  /** The only numbers an AI explanation may cite. Msg facts are rendered in the explanation's language. */
  facts: Record<string, string | Quantity | Msg>;
}

export interface MonthMetrics {
  month: string;
  netRevenue: Cents;
  grossProfit: Cents;
  operatingProfit: Cents;
}

export interface OverviewMetrics {
  month: string | null;
  revenue: Cents;
  operatingProfit: Cents;
  margin: number;
  previous: { revenue: Cents; operatingProfit: Cents; margin: number } | null;
  trend: MonthMetrics[];
}

export interface CoverageItem {
  analyzer: AnalyzerId;
  status: "finding" | "no_issue" | "not_applicable";
  reason: Msg;
}

export interface EngineResult {
  metrics: OverviewMetrics;
  findings: Finding[];
  coverage: CoverageItem[];
}

export interface Narrative {
  title: string;
  problem: string;
  rootCause: string;
  recommendedAction: string;
}
/** Explanations are stored for every locale, each with where it came from. */
export type LocalizedNarratives = Record<"he" | "en", Narrative & { source: "ai" | "template" }>;

import type { FinanceFact, InventoryFact, SalesFact } from "@/domain/types";
import { toCents } from "@/domain/money";

/**
 * Priority ERP (REST API, OData) → monthly fact rows. Pure (no network, no DB).
 * Sales come from finalised customer invoice lines, stock from warehouse balances, and costs
 * from supplier invoice lines for non-stock items. Amounts are turned into the company's own
 * currency with the invoice's exchange rate.
 */

/** A line of SALESINVOICEITEMS or PURCHASEINVOICEITEMS (only finalised invoices are requested). */
export interface InvoiceLine {
  IV: number; // invoice id
  IVDATE: string; // "2026-11-03T00:00:00Z"
  DEBIT: string | null; // "C" marks a credit note
  CUSTNAME?: string | null;
  PARTNAME: string | null;
  TQUANT: number;
  PRICE: number; // unit price before discounts
  DISPRICE: number; // line total after all discounts
  EXCH: number; // invoice currency → company currency
  ACCDES?: string | null; // ledger account name (purchases)
}
/** A line of LOGPART. TYPE "O" is a non-stock item (a service or an expense). */
export interface Part {
  PARTNAME: string;
  TYPE: string | null;
  FAMILYDES: string | null;
  COST: number;
  PRICE: number; // standard cost
  BASEPLPRICE: number; // base price list
}
export interface Balance {
  PARTNAME: string;
  TBALANCE: number;
}
export interface PriorityRows {
  sales: InvoiceLine[];
  purchases: InvoiceLine[];
  parts: Part[];
  balances: Balance[];
}

/** Months of sales and costs stored per sync, and of stock movement. */
export const HISTORY_MONTHS = 12;
const INVENTORY_MONTHS = 6;
const UNSPECIFIED = "Unspecified";

/** The `n` months ending at `last` ("YYYY-MM"), oldest first. */
export function monthsEnding(last: string, n: number): string[] {
  const [y, m] = last.split("-").map(Number);
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1)).toISOString().slice(0, 7));
}

export interface Query {
  entity: string;
  select: string;
  filter?: string;
  orderby: string;
}

/**
 * What a sync reads. Sales go back twice as far as what is stored, so "new customer" means
 * no purchase in at least the year before.
 */
export function priorityQueries(lastMonth: string): Record<keyof PriorityRows, Query> {
  const [y, m] = lastMonth.split("-").map(Number);
  const end = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  const since = (months: number) =>
    `IVDATE ge ${monthsEnding(lastMonth, months)[0]}-01T00:00:00Z and IVDATE lt ${end}T00:00:00Z and FINAL eq 'Y'`;
  return {
    sales: { entity: "SALESINVOICEITEMS", select: "IV,IVDATE,DEBIT,CUSTNAME,PARTNAME,TQUANT,PRICE,DISPRICE,EXCH", filter: since(HISTORY_MONTHS * 2), orderby: "IV,KLINE" },
    purchases: { entity: "PURCHASEINVOICEITEMS", select: "IV,IVDATE,DEBIT,PARTNAME,TQUANT,PRICE,DISPRICE,EXCH,ACCDES", filter: since(HISTORY_MONTHS), orderby: "IV,KLINE" },
    parts: { entity: "LOGPART", select: "PARTNAME,TYPE,FAMILYDES,COST,PRICE,BASEPLPRICE", orderby: "PARTNAME" },
    // CUST -1 is the regular "goods" status: stock the business holds and can sell.
    balances: { entity: "PARTBAL", select: "PARTNAME,TBALANCE", filter: "CUST eq -1", orderby: "PART,WARHS,SERIAL,ACT" },
  };
}

/**
 * The address of a company's Priority API, cleaned up. Only public https addresses are accepted,
 * because the server calls whatever is typed here.
 */
export function normalizeServiceUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  const isName = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) && /[a-z]/.test(host.split(".").at(-1)!);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || !isName) return null;
  if (/(^|\.)(localhost|local|internal|lan|home|corp)$/.test(host)) return null;
  if (!/\/odata\/priority\/[^/]+\/[^/]+\/?$/i.test(url.pathname)) return null;
  return `${url.origin}${url.pathname.replace(/\/+$/, "")}`;
}

const cents = (amount: number) => toCents(amount) ?? 0;
const monthOf = (l: InvoiceLine) => l.IVDATE.slice(0, 7);
const rate = (l: InvoiceLine) => (l.EXCH > 0 ? l.EXCH : 1);
const isCredit = (l: InvoiceLine) => l.DEBIT === "C";

function add<K>(map: Map<K, number>, key: K, n: number) {
  map.set(key, (map.get(key) ?? 0) + n);
}

export function buildFacts(rows: PriorityRows, lastMonth: string): { sales: SalesFact[]; inventory: InventoryFact[]; finance: FinanceFact[] } {
  const months = new Set(monthsEnding(lastMonth, HISTORY_MONTHS));
  const parts = new Map(rows.parts.map((p) => [p.PARTNAME, p]));
  const part = (l: InvoiceLine) => (l.PARTNAME ? parts.get(l.PARTNAME) : undefined);
  const family = (l: InvoiceLine) => part(l)?.FAMILYDES?.trim() || UNSPECIFIED;
  const unitCost = (p: Part | undefined) => (p ? p.COST || p.PRICE : 0);

  // ---- Sales: one row per month and product family.
  const firstPurchase = new Map<string, string>();
  for (const l of rows.sales) {
    if (isCredit(l) || !l.CUSTNAME) continue;
    const first = firstPurchase.get(l.CUSTNAME);
    if (!first || monthOf(l) < first) firstPurchase.set(l.CUSTNAME, monthOf(l));
  }
  const sales = new Map<string, SalesFact & { gross: number; disc: number; ret: number; cost: number }>();
  const salesRow = (month: string, productCategory: string) => {
    const key = `${month}|${productCategory}`;
    let r = sales.get(key);
    if (!r) {
      r = {
        month, productCategory, channel: UNSPECIFIED, orderSize: "regular", orders: 0, grossRevenue: 0, discounts: 0, returnsAmount: 0,
        returnedOrders: 0, cogs: 0, shippingCost: 0, shippingCharged: 0, newCustomers: 0, gross: 0, disc: 0, ret: 0, cost: 0,
      };
      sales.set(key, r);
    }
    return r;
  };
  const invoices = new Map<number, InvoiceLine[]>();
  for (const l of rows.sales) {
    if (!months.has(monthOf(l))) continue;
    invoices.set(l.IV, [...(invoices.get(l.IV) ?? []), l]);
  }
  const welcomed = new Set<string>();
  for (const lines of invoices.values()) {
    const month = monthOf(lines[0]);
    const byFamily = new Map<string, number>();
    for (const l of lines) {
      const r = salesRow(month, family(l));
      const total = l.DISPRICE * rate(l);
      add(byFamily, family(l), Math.abs(total));
      if (isCredit(l)) r.ret += total;
      else {
        const gross = Math.max(l.TQUANT * l.PRICE * rate(l), total);
        r.gross += gross;
        r.disc += gross - total;
        r.cost += l.TQUANT * unitCost(part(l));
      }
    }
    // The invoice itself is counted once, under the family that makes up most of it.
    const main = salesRow(month, [...byFamily].sort((a, b) => b[1] - a[1])[0][0]);
    if (isCredit(lines[0])) main.returnedOrders += 1;
    else {
      main.orders += 1;
      const customer = lines[0].CUSTNAME;
      if (customer && firstPurchase.get(customer) === month && !welcomed.has(customer)) {
        welcomed.add(customer);
        main.newCustomers += 1;
      }
    }
  }
  const salesFacts = [...sales.values()].map(({ gross, disc, ret, cost, ...r }) => ({
    ...r, grossRevenue: cents(gross), discounts: cents(disc), returnsAmount: cents(ret), cogs: cents(cost),
  }));

  // ---- Costs: supplier invoice lines that are not stock, by ledger account.
  const isStock = (l: InvoiceLine) => {
    const p = part(l);
    return Boolean(p && p.TYPE !== "O");
  };
  const costs = new Map<string, number>();
  for (const l of rows.purchases) {
    if (!months.has(monthOf(l)) || isStock(l)) continue;
    add(costs, `${monthOf(l)}|${l.ACCDES?.trim() || UNSPECIFIED}`, l.DISPRICE * rate(l) * (isCredit(l) ? -1 : 1));
  }
  const finance: FinanceFact[] = [...costs]
    .filter(([, amount]) => amount > 0)
    .map(([key, amount]) => ({ month: key.slice(0, 7), category: key.slice(8), amount: cents(amount), behavior: "fixed" }));

  // ---- Stock: one row per month and item, so quiet months count as zero sales.
  const invMonths = monthsEnding(lastMonth, INVENTORY_MONTHS);
  const sold = new Map<string, number>();
  const soldValue = new Map<string, number>();
  const bought = new Map<string, number>();
  const onHand = new Map<string, number>();
  const skus = new Set<string>();
  const stockLine = (l: InvoiceLine) => invMonths.includes(monthOf(l)) && !isCredit(l) && l.PARTNAME && parts.get(l.PARTNAME)?.TYPE !== "O";
  for (const l of rows.sales) {
    if (!stockLine(l)) continue;
    skus.add(l.PARTNAME!);
    add(sold, `${monthOf(l)}|${l.PARTNAME}`, l.TQUANT);
    add(sold, l.PARTNAME!, l.TQUANT);
    add(soldValue, l.PARTNAME!, l.DISPRICE * rate(l));
  }
  for (const l of rows.purchases) {
    if (!stockLine(l)) continue;
    skus.add(l.PARTNAME!);
    add(bought, `${monthOf(l)}|${l.PARTNAME}`, l.TQUANT);
  }
  for (const b of rows.balances) {
    if (b.TBALANCE <= 0 || parts.get(b.PARTNAME)?.TYPE === "O") continue;
    skus.add(b.PARTNAME);
    add(onHand, b.PARTNAME, b.TBALANCE);
  }
  // Capped at what the database's whole-number columns hold, so one absurd balance can't fail the sync.
  const whole = (n: number | undefined) => Math.min(2_147_483_647, Math.max(0, Math.round(n ?? 0)));
  const inventory: InventoryFact[] = [...skus].flatMap((sku) => {
    const p = parts.get(sku);
    const units = sold.get(sku) ?? 0;
    const unitPrice = cents(p?.BASEPLPRICE || (units > 0 ? (soldValue.get(sku) ?? 0) / units : 0));
    return invMonths.map((month) => ({
      month,
      sku,
      category: p?.FAMILYDES?.trim() || UNSPECIFIED,
      // Priority gives today's balance only, so it is stored on the latest month.
      onHandUnits: month === lastMonth ? whole(onHand.get(sku)) : 0,
      unitCost: cents(unitCost(p)),
      unitPrice,
      unitsSold: whole(sold.get(`${month}|${sku}`)),
      stockoutDays: 0,
      purchasedUnits: whole(bought.get(`${month}|${sku}`)),
      leadTimeDays: 0,
    }));
  });

  return { sales: salesFacts, inventory, finance };
}

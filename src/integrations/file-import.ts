import Papa from "papaparse";
import { readSheet } from "read-excel-file/node";
import type { Category } from "@/domain/types";
import { toCents } from "@/domain/money";

/**
 * File import: CSV/XLSX → mapped columns → validated fact rows. Pure (no DB), shared by
 * file upload and Gmail attachments. Money in files is in normal currency units (12.50).
 */

type FieldType = "month" | "money" | "int" | "text" | "size" | "behavior";
interface Field {
  key: string;
  label: string;
  type: FieldType;
  required: boolean;
  aliases: string[];
  example: [string, string];
}

const f = (key: string, label: string, type: FieldType, required: boolean, aliases: string[], example: [string, string]): Field => ({ key, label, type, required, aliases, example });

export const FIELDS: Record<Category, Field[]> = {
  sales: [
    f("month", "Month", "month", true, ["date", "period", "month", "חודש", "תאריך", "תקופה"], ["2026-10", "2026-10"]),
    f("channel", "Sales channel", "text", true, ["channel", "source", "utm source", "marketing channel", "ערוץ", "ערוץ מכירה", "מקור"], ["Google Ads", "Organic"]),
    f("productCategory", "Product category", "text", false, ["category", "product category", "product type", "service", "קטגוריה", "קטגוריית מוצר", "סוג מוצר", "שירות"], ["Apparel", "Home"]),
    f("orderSize", "Order size (small/regular)", "size", false, ["order size", "size", "basket", "גודל הזמנה"], ["regular", "small"]),
    f("orders", "Orders", "int", true, ["orders", "order count", "transactions", "engagements", "הזמנות", "מספר הזמנות", "עסקאות"], ["120", "45"]),
    f("grossRevenue", "Gross revenue", "money", true, ["gross revenue", "revenue", "gross sales", "sales", "הכנסות", "מכירות", "הכנסה ברוטו", "מחזור"], ["10500.00", "990.00"]),
    f("discounts", "Discounts", "money", false, ["discounts", "discount", "הנחות", "הנחה"], ["420.00", "30.00"]),
    f("returnsAmount", "Returns / refunds", "money", false, ["returns", "refunds", "returns amount", "החזרות", "זיכויים", "סכום החזרות"], ["800.00", "50.00"]),
    f("returnedOrders", "Returned orders", "int", false, ["returned orders", "return count", "הזמנות שהוחזרו", "מספר החזרות"], ["9", "2"]),
    f("cogs", "Product cost (COGS)", "money", true, ["cogs", "cost of goods", "product cost", "cost", "עלות המכר", "עלות מוצרים", "עלות"], ["4700.00", "440.00"]),
    f("shippingCost", "Shipping cost", "money", false, ["shipping cost", "fulfillment cost", "shipping", "עלות משלוח", "משלוחים"], ["780.00", "290.00"]),
    f("shippingCharged", "Shipping charged to customers", "money", false, ["shipping charged", "shipping revenue", "shipping income", "דמי משלוח", "משלוח שנגבה"], ["0", "0"]),
    f("newCustomers", "New customers", "int", false, ["new customers", "first time customers", "לקוחות חדשים"], ["60", "12"]),
  ],
  marketing: [
    f("month", "Month", "month", true, ["date", "period", "month", "חודש", "תאריך", "תקופה"], ["2026-10", "2026-10"]),
    f("channel", "Channel", "text", true, ["channel", "platform", "campaign channel", "source", "ערוץ", "פלטפורמה", "מקור"], ["Google Ads", "Meta Ads"]),
    f("spend", "Ad spend", "money", true, ["spend", "cost", "amount spent", "ad spend", "הוצאה", "הוצאות פרסום", "עלות", "סכום שהוצא", "תקציב"], ["9000.00", "7500.00"]),
    f("clicks", "Clicks", "int", false, ["clicks", "link clicks", "קליקים", "הקלקות"], ["8200", "6900"]),
    f("attributedOrders", "Orders (attributed)", "int", false, ["orders", "conversions", "purchases", "results", "הזמנות", "המרות", "רכישות"], ["640", "480"]),
    f("attributedRevenue", "Revenue (attributed)", "money", false, ["revenue", "conversion value", "purchase value", "הכנסות", "ערך המרות", "ערך רכישות"], ["43000.00", "32000.00"]),
    f("newCustomers", "New customers", "int", false, ["new customers", "לקוחות חדשים"], ["350", "260"]),
  ],
  inventory: [
    f("month", "Month", "month", true, ["date", "period", "month", "snapshot date", "חודש", "תאריך", "תקופה"], ["2026-10", "2026-10"]),
    f("sku", "SKU", "text", true, ["sku", "item", "product id", "item code", "מק\"ט", "מקט", "פריט", "קוד פריט"], ["FOO-101", "HOM-107"]),
    f("category", "Category", "text", false, ["category", "product category", "קטגוריה", "משפחה"], ["Footwear", "Home"]),
    f("onHandUnits", "Units on hand", "int", true, ["on hand", "stock", "quantity on hand", "units on hand", "qty", "מלאי", "יתרה", "כמות במלאי", "יתרת מלאי"], ["40", "1900"]),
    f("unitCost", "Unit cost", "money", true, ["unit cost", "cost", "cost per unit", "עלות ליחידה", "עלות יחידה", "עלות"], ["32.00", "18.50"]),
    f("unitPrice", "Unit price", "money", true, ["unit price", "price", "retail price", "מחיר ליחידה", "מחיר", "מחיר מכירה"], ["79.00", "44.00"]),
    f("unitsSold", "Units sold", "int", true, ["units sold", "sold", "sales units", "quantity sold", "יחידות שנמכרו", "נמכרו", "כמות שנמכרה"], ["210", "150"]),
    f("stockoutDays", "Days out of stock", "int", false, ["stockout days", "days out of stock", "out of stock days", "ימים בלי מלאי", "ימי חוסר"], ["7", "0"]),
    f("purchasedUnits", "Units purchased", "int", false, ["purchased", "units purchased", "received", "יחידות שנרכשו", "נרכשו", "התקבלו"], ["200", "160"]),
    f("leadTimeDays", "Supplier lead time (days)", "int", false, ["lead time", "lead time days", "זמן אספקה", "ימי אספקה"], ["21", "30"]),
  ],
  finance: [
    f("month", "Month", "month", true, ["date", "period", "month", "חודש", "תאריך", "תקופה"], ["2026-10", "2026-10"]),
    f("category", "Expense category", "text", true, ["category", "account", "expense", "expense type", "קטגוריה", "סעיף", "חשבון", "הוצאה", "סוג הוצאה"], ["Payroll", "Rent & utilities"]),
    f("amount", "Amount", "money", true, ["amount", "total", "value", "סכום", "סה\"כ", "סהכ"], ["19000.00", "4500.00"]),
    f("behavior", "Fixed or variable", "behavior", false, ["behavior", "type", "fixed/variable", "קבוע/משתנה", "סוג"], ["fixed", "fixed"]),
  ],
};

export interface Table {
  headers: string[];
  rows: string[][];
}
export type Mapping = Record<string, number | null>; // field key → column index
/** Language-neutral; the UI renders the sentence. `field` is a field key ("columns" for missing columns). */
export interface RowError {
  row: number; // 1-based data row (header excluded); 0 for missing columns
  field: string;
  code: "empty" | "not_month" | "not_amount" | "not_whole_number" | "missing_columns";
  value: string; // the bad cell, or the missing field keys joined with ","
}

const MAX_ROWS = 20_000;

export async function parseFile(fileName: string, bytes: Buffer): Promise<Table> {
  const lower = fileName.toLowerCase();
  let grid: string[][];
  if (lower.endsWith(".xlsx")) {
    const sheet = await readSheet(bytes);
    grid = sheet.map((r) => r.map(cellToString));
  } else if (lower.endsWith(".csv") || lower.endsWith(".txt")) {
    const res = Papa.parse<string[]>(bytes.toString("utf8").replace(/^﻿/, ""), { skipEmptyLines: "greedy" });
    grid = res.data.map((r) => r.map((c) => String(c ?? "")));
  } else throw new ImportError("unsupported_file", "Please upload a .csv or .xlsx file.");
  const [headers = [], ...rows] = grid.filter((r) => r.some((c) => c.trim() !== ""));
  if (headers.length === 0) throw new ImportError("empty_file", "The file is empty.");
  if (rows.length > MAX_ROWS) throw new ImportError("too_many_rows", `Files can have up to ${MAX_ROWS} rows. Group rows by month first.`);
  return { headers: headers.map((h) => h.trim()), rows };
}

export class ImportError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

function cellToString(c: unknown): string {
  if (c == null) return "";
  if (c instanceof Date) return c.toISOString().slice(0, 10);
  return String(c);
}

const norm = (s: string) => s.toLowerCase().replace(/[_\-./()]+/g, " ").replace(/\s+/g, " ").trim();

export function suggestMapping(category: Category, headers: string[]): Mapping {
  const normalized = headers.map(norm);
  const used = new Set<number>();
  const mapping: Mapping = {};
  for (const field of FIELDS[category]) {
    const candidates = [norm(field.key.replace(/([A-Z])/g, " $1")), norm(field.label), ...field.aliases.map(norm)];
    const idx = normalized.findIndex((h, i) => !used.has(i) && candidates.includes(h));
    mapping[field.key] = idx >= 0 ? idx : null;
    if (idx >= 0) used.add(idx);
  }
  return mapping;
}

/**
 * Works out what kind of data a file holds from its column names: the kind whose required
 * columns are all found and that matches the most columns. Null when nothing fits or two kinds
 * fit equally well; then the person is asked.
 */
export function detectCategory(headers: string[]): Category | null {
  const scored = (Object.keys(FIELDS) as Category[]).flatMap((category) => {
    const mapping = suggestMapping(category, headers);
    if (FIELDS[category].some((fl) => fl.required && mapping[fl.key] == null)) return [];
    return [{ category, matched: Object.values(mapping).filter((i) => i != null).length }];
  });
  scored.sort((a, b) => b.matched - a.matched);
  if (scored.length === 0 || scored[0].matched === scored[1]?.matched) return null;
  return scored[0].category;
}

// A full date with the year last: 01/10/2026 or 01.10.2026. Day-first or month-first depends on the country.
const SHORT_DATE = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/;

export function parseMonth(raw: string, dayFirst = false): string | null {
  const s = raw.trim();
  let m = s.match(/^(\d{4})[-/](\d{1,2})(?:[-/]\d{1,2})?/);
  if (m) return valid(+m[1], +m[2]);
  m = s.match(/^(\d{1,2})[-/](\d{4})$/);
  if (m) return valid(+m[2], +m[1]);
  m = s.match(SHORT_DATE);
  if (m) return valid(+m[3], dayFirst ? +m[2] : +m[1]);
  return null;
}

/**
 * Whether a column of dates is written day-first. A value over 12 in either position settles it
 * for the whole column; when every date is ambiguous (01/10/2026) the caller's default is used.
 */
export function detectDayFirst(values: string[], fallback: boolean): boolean {
  const dates = values.map((v) => v.trim().match(SHORT_DATE)).filter((m) => m !== null);
  if (dates.some((m) => +m[1] > 12)) return true;
  if (dates.some((m) => +m[2] > 12)) return false;
  return fallback;
}
const valid = (y: number, mo: number) => (y >= 2000 && y <= 2100 && mo >= 1 && mo <= 12 ? `${y}-${String(mo).padStart(2, "0")}` : null);

export function validateRows(category: Category, table: Table, mapping: Mapping, opts: { dayFirst?: boolean } = {}) {
  const fields = FIELDS[category];
  const monthCol = mapping.month;
  const dayFirst = detectDayFirst(monthCol == null ? [] : table.rows.map((r) => String(r[monthCol] ?? "")), opts.dayFirst ?? false);
  const errors: RowError[] = [];
  const missing = fields.filter((fl) => fl.required && mapping[fl.key] == null).map((fl) => fl.key);
  if (missing.length) {
    errors.push({ row: 0, field: "columns", code: "missing_columns", value: missing.join(",") });
    return { records: [], errors };
  }

  const records: Record<string, unknown>[] = [];
  table.rows.forEach((cells, i) => {
    const rec: Record<string, unknown> = {};
    let ok = true;
    for (const fl of fields) {
      const idx = mapping[fl.key];
      const raw = idx == null ? "" : String(cells[idx] ?? "").trim();
      const fail = (code: RowError["code"]) => {
        ok = false;
        if (errors.length < 50) errors.push({ row: i + 1, field: fl.key, code, value: raw });
      };
      if (raw === "") {
        if (fl.required) fail("empty");
        else rec[fl.key] = defaultFor(fl);
        continue;
      }
      switch (fl.type) {
        case "month": {
          const m = parseMonth(raw, dayFirst);
          if (m) rec[fl.key] = m;
          else fail("not_month");
          break;
        }
        case "money": {
          const c = toCents(raw);
          if (c == null) fail("not_amount");
          else rec[fl.key] = c;
          break;
        }
        case "int": {
          const n = Number(raw.replace(/,/g, ""));
          if (!Number.isFinite(n) || n < 0) fail("not_whole_number");
          else rec[fl.key] = Math.round(n);
          break;
        }
        case "size":
          rec[fl.key] = /small|under|low/i.test(raw) ? "small" : "regular";
          break;
        case "behavior":
          rec[fl.key] = /var/i.test(raw) ? "variable" : "fixed";
          break;
        default:
          rec[fl.key] = raw.slice(0, 120);
      }
    }
    if (ok) records.push(rec);
  });
  return { records, errors };
}

function defaultFor(fl: Field): unknown {
  if (fl.type === "size") return "regular";
  if (fl.type === "behavior") return "fixed";
  if (fl.type === "text") return "Unspecified";
  return 0;
}

export function templateCsv(category: Category): string {
  const fields = FIELDS[category];
  const header = fields.map((fl) => fl.key.replace(/([A-Z])/g, "_$1").toLowerCase()).join(",");
  const rows = [0, 1].map((i) => fields.map((fl) => csvCell(fl.example[i])).join(","));
  return [header, ...rows].join("\n") + "\n";
}
const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

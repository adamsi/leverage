import Papa from "papaparse";
import writeXlsxFile from "write-excel-file/node";
import { CATEGORIES, type Category, type Datasets, type EngineResult } from "@/domain/types";
import { runEngine } from "@/engine";
import { PROFILES, type ProfileId } from "@/engine/profiles";
import { FIELDS, parseFile, suggestMapping, validateRows, type RowError, type Table } from "./file-import";
import { generateFromPreset, type Preset } from "./simulated";

/**
 * Three made-up businesses with ready-made files (CSV and Excel) for the admin panel: for demos,
 * support and testing the import. Pure and deterministic. Each one is a different kind of business
 * with its own channels, categories, size and currency.
 */
export interface Example {
  id: string;
  name: string;
  description: string;
  profile: ProfileId;
  currency: string;
  seed: number;
  preset: Preset;
}

export const EXAMPLES: Example[] = [
  {
    id: "urban-threads",
    name: "Urban Threads",
    description: "Online fashion shop. Sells through ads, email and a marketplace; holds stock.",
    profile: "retail_ecommerce",
    currency: "USD",
    seed: 101,
    preset: {
      monthlyOrders: 3400,
      smallShare: 0.28,
      smallAvg: 2_400,
      regularAvg: 9_200,
      cogsRate: 0.46,
      shippingPerOrder: 620,
      categories: ["Dresses", "Denim", "Sneakers", "Bags"],
      channels: [
        { name: "Google Ads", orderShare: 0.26, spend: 1_250_000, discountRate: 0.05, returnRate: 0.09 },
        { name: "TikTok Ads", orderShare: 0.2, spend: 1_100_000, discountRate: 0.14, returnRate: 0.3 },
        { name: "Email", orderShare: 0.14, spend: 150_000, discountRate: 0.06, returnRate: 0.06 },
        { name: "Marketplace", orderShare: 0.12, spend: 0, discountRate: 0.04, returnRate: 0.1 },
        { name: "Organic", orderShare: 0.28, spend: 0, discountRate: 0.03, returnRate: 0.07 },
      ],
      overheads: [
        { category: "Payroll", amount: 2_600_000 },
        { category: "Warehouse rent", amount: 620_000 },
        { category: "Software", amount: 260_000 },
        { category: "Insurance & other", amount: 240_000 },
      ],
      paymentFeeRate: 0.029,
      inventory: { overstock: ["Bags", "Denim"], stockout: "Sneakers" },
      growthCategory: "Dresses",
      highReturnCategory: "Sneakers",
    },
  },
  {
    id: "brightside-accounting",
    name: "Brightside Accounting",
    description: "Accounting firm with 12 people. Sells services, no stock; most clients come by referral.",
    profile: "professional_services",
    currency: "GBP",
    seed: 202,
    preset: {
      monthlyOrders: 95,
      smallShare: 0.4,
      smallAvg: 18_000,
      regularAvg: 210_000,
      cogsRate: 0.42,
      shippingPerOrder: 0,
      categories: ["Bookkeeping", "Payroll services", "Tax returns", "Advisory"],
      channels: [
        { name: "Google Ads", orderShare: 0.24, spend: 380_000, discountRate: 0.03, returnRate: 0.03 },
        { name: "LinkedIn Ads", orderShare: 0.1, spend: 820_000, discountRate: 0.1, returnRate: 0.16 },
        { name: "Referrals", orderShare: 0.44, spend: 0, discountRate: 0.02, returnRate: 0.01 },
        { name: "Website", orderShare: 0.22, spend: 0, discountRate: 0.02, returnRate: 0.02 },
      ],
      overheads: [
        { category: "Payroll", amount: 3_700_000 },
        { category: "Office rent", amount: 520_000 },
        { category: "Software", amount: 190_000 },
        { category: "Professional insurance", amount: 150_000 },
      ],
      paymentFeeRate: 0.02,
      inventory: null,
      growthCategory: "Advisory",
      highReturnCategory: null,
    },
  },
  {
    id: "green-leaf",
    name: "Green Leaf Home & Garden",
    description: "Small home and garden shop in Israel. Fewer, larger orders; bulky items that cost a lot to ship.",
    profile: "retail_ecommerce",
    currency: "ILS",
    seed: 303,
    preset: {
      monthlyOrders: 900,
      smallShare: 0.36,
      smallAvg: 6_500,
      regularAvg: 42_000,
      cogsRate: 0.52,
      shippingPerOrder: 2_900,
      categories: ["Plants", "Garden tools", "Outdoor furniture", "Planters"],
      channels: [
        { name: "Facebook Ads", orderShare: 0.3, spend: 1_400_000, discountRate: 0.12, returnRate: 0.24 },
        { name: "Google Ads", orderShare: 0.22, spend: 950_000, discountRate: 0.04, returnRate: 0.06 },
        { name: "WhatsApp", orderShare: 0.16, spend: 0, discountRate: 0.03, returnRate: 0.04 },
        { name: "Store walk-in", orderShare: 0.32, spend: 0, discountRate: 0.02, returnRate: 0.05 },
      ],
      overheads: [
        { category: "Payroll", amount: 4_800_000 },
        { category: "Shop rent", amount: 1_600_000 },
        { category: "Delivery van", amount: 450_000 },
        { category: "Software & other", amount: 280_000 },
      ],
      paymentFeeRate: 0.018,
      inventory: { overstock: ["Outdoor furniture", "Planters"], stockout: "Plants" },
      growthCategory: "Plants",
      highReturnCategory: "Outdoor furniture",
    },
  },
];

export const getExample = (id: string) => EXAMPLES.find((e) => e.id === id);

export function exampleData(ex: Example, endMonth: string): Datasets {
  return generateFromPreset(ex.preset, ex.seed, endMonth);
}

/** The file categories this business has (a services firm has no inventory file). */
export function exampleCategories(ex: Example): Category[] {
  return CATEGORIES.filter((c) => c !== "inventory" || ex.preset.inventory !== null);
}

const header = (key: string) => key.replace(/([A-Z])/g, "_$1").toLowerCase();

/** One file as a grid, in the same shape a customer would upload: money in normal units, not cents. */
export function exampleTable(ex: Example, category: Category, endMonth: string): Table {
  const fields = FIELDS[category];
  const rows = (exampleData(ex, endMonth)[category] as unknown as Record<string, string | number>[]).map((r) =>
    fields.map((fl) => (fl.type === "money" ? (Number(r[fl.key]) / 100).toFixed(2) : String(r[fl.key]))),
  );
  return { headers: fields.map((fl) => header(fl.key)), rows };
}

export const tableCsv = (t: Table) => Papa.unparse([t.headers, ...t.rows]) + "\n";

export async function tableXlsx(category: Category, t: Table): Promise<Buffer> {
  const types = FIELDS[category].map((fl) => fl.type);
  const data = [
    t.headers.map((h) => ({ value: h, fontWeight: "bold" as const })),
    ...t.rows.map((r) => r.map((c, i) => (types[i] === "money" || types[i] === "int" ? { value: Number(c), type: Number } : { value: c, type: String }))),
  ];
  return writeXlsxFile(data, { sheet: category }).toBuffer();
}

export interface FileCheck {
  category: Category;
  format: "csv" | "xlsx";
  rows: number;
  accepted: number;
  months: number;
  errors: RowError[];
}

/**
 * Sends every file of the example through the same steps as a customer upload (read the file →
 * match the columns → validate the rows), then runs the analysis on the rows that passed.
 */
export async function checkExample(ex: Example, endMonth: string): Promise<{ files: FileCheck[]; result: EngineResult }> {
  const files: FileCheck[] = [];
  const data: Datasets = { sales: [], marketing: [], inventory: [], finance: [] };
  for (const category of exampleCategories(ex)) {
    const table = exampleTable(ex, category, endMonth);
    for (const format of ["csv", "xlsx"] as const) {
      const bytes = format === "csv" ? Buffer.from(tableCsv(table)) : await tableXlsx(category, table);
      const parsed = await parseFile(`${category}.${format}`, bytes);
      const { records, errors } = validateRows(category, parsed, suggestMapping(category, parsed.headers));
      files.push({ category, format, rows: parsed.rows.length, accepted: records.length, months: new Set(records.map((r) => r.month)).size, errors });
      if (format === "csv") (data[category] as unknown[]) = records;
    }
  }
  return { files, result: runEngine(data, PROFILES[ex.profile]) };
}

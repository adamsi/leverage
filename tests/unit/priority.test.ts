import { describe, expect, it } from "vitest";
import { buildFacts, monthsEnding, normalizeServiceUrl, priorityQueries, type InvoiceLine, type Part } from "@/integrations/priority";

const part = (PARTNAME: string, patch: Partial<Part> = {}): Part => ({ PARTNAME, TYPE: "R", FAMILYDES: "Lamps", COST: 40, PRICE: 0, BASEPLPRICE: 100, ...patch });
const line = (IV: number, IVDATE: string, patch: Partial<InvoiceLine> = {}): InvoiceLine => ({
  IV, IVDATE: `${IVDATE}T00:00:00Z`, DEBIT: "D", CUSTNAME: "C1", PARTNAME: "LAMP", TQUANT: 2, PRICE: 100, DISPRICE: 200, EXCH: 1, ...patch,
});
const parts = [part("LAMP"), part("CABLE", { FAMILYDES: "Cables", COST: 0, PRICE: 5, BASEPLPRICE: 0 }), part("RENT", { TYPE: "O", FAMILYDES: null })];

describe("Priority months and queries", () => {
  it("lists months oldest first, across a year end", () => {
    expect(monthsEnding("2026-02", 4)).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
  });

  it("asks for finalised invoices up to the end of the last full month", () => {
    const q = priorityQueries("2026-11");
    expect(q.sales.filter).toBe("IVDATE ge 2024-12-01T00:00:00Z and IVDATE lt 2026-12-01T00:00:00Z and FINAL eq 'Y'");
    expect(q.purchases.filter).toBe("IVDATE ge 2025-12-01T00:00:00Z and IVDATE lt 2026-12-01T00:00:00Z and FINAL eq 'Y'");
  });
});

describe("Priority address", () => {
  it("accepts a public https Priority address and trims the end", () => {
    expect(normalizeServiceUrl(" https://erp.example.co.il/odata/Priority/tabula.ini/acme/ ")).toBe("https://erp.example.co.il/odata/Priority/tabula.ini/acme");
  });

  it.each([
    "http://erp.example.com/odata/Priority/tabula.ini/acme",
    "https://localhost/odata/Priority/tabula.ini/acme",
    "https://10.0.0.5/odata/Priority/tabula.ini/acme",
    "https://[::1]/odata/Priority/tabula.ini/acme",
    "https://db.internal/odata/Priority/tabula.ini/acme",
    "https://user:pw@erp.example.com/odata/Priority/tabula.ini/acme",
    "https://erp.example.com/some/other/page",
    "not an address",
  ])("refuses %s", (raw) => {
    expect(normalizeServiceUrl(raw)).toBeNull();
  });
});

describe("Priority rows → facts", () => {
  it("groups sales by month and family, with discounts, returns, cost and new customers", () => {
    const { sales } = buildFacts(
      {
        parts,
        balances: [],
        purchases: [],
        sales: [
          line(1, "2025-06-10"), // C1's first purchase is before the stored year
          line(2, "2026-10-05"),
          line(3, "2026-10-20", { CUSTNAME: "C2", TQUANT: 1, DISPRICE: 90 }), // 10% discount
          line(3, "2026-10-20", { CUSTNAME: "C2", PARTNAME: "CABLE", TQUANT: 4, PRICE: 10, DISPRICE: 40 }),
          line(4, "2026-11-02", { CUSTNAME: "C2", DEBIT: "C", TQUANT: 1, DISPRICE: 100 }), // credit note
          line(5, "2026-11-03", { CUSTNAME: "C3", DISPRICE: 200, EXCH: 3.5 }), // foreign currency
        ],
      },
      "2026-11",
    );
    const row = (month: string, cat: string) => sales.find((r) => r.month === month && r.productCategory === cat)!;
    expect(sales.map((r) => `${r.month} ${r.productCategory}`).sort()).toEqual(["2026-10 Cables", "2026-10 Lamps", "2026-11 Lamps"]);
    expect(row("2026-10", "Lamps")).toMatchObject({ orders: 2, grossRevenue: 30000, discounts: 1000, cogs: 12000, newCustomers: 1, returnedOrders: 0 });
    // The mixed invoice is counted once, under the family with most of its value (Lamps).
    expect(row("2026-10", "Cables")).toMatchObject({ orders: 0, grossRevenue: 4000, cogs: 2000, newCustomers: 0 });
    expect(row("2026-11", "Lamps")).toMatchObject({ orders: 1, grossRevenue: 70000, returnsAmount: 10000, returnedOrders: 1, newCustomers: 1 });
    expect(sales.every((r) => r.channel === "Unspecified" && r.orderSize === "regular")).toBe(true);
  });

  it("gives every stocked or sold item a row for each of the last six months", () => {
    const { inventory } = buildFacts(
      {
        parts,
        balances: [{ PARTNAME: "LAMP", TBALANCE: 30 }, { PARTNAME: "LAMP", TBALANCE: 12.4 }, { PARTNAME: "RENT", TBALANCE: 5 }, { PARTNAME: "CABLE", TBALANCE: 0 }],
        sales: [line(1, "2026-10-05", { TQUANT: 7, DISPRICE: 700 }), line(2, "2026-01-05")],
        purchases: [line(9, "2026-09-01", { TQUANT: 50, DISPRICE: 2000 })],
      },
      "2026-11",
    );
    expect(inventory.map((r) => r.month)).toEqual(["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]);
    expect(inventory.every((r) => r.sku === "LAMP" && r.category === "Lamps" && r.unitCost === 4000 && r.unitPrice === 10000)).toBe(true);
    expect(inventory.map((r) => r.onHandUnits)).toEqual([0, 0, 0, 0, 0, 42]);
    expect(inventory.map((r) => r.unitsSold)).toEqual([0, 0, 0, 0, 7, 0]);
    expect(inventory.map((r) => r.purchasedUnits)).toEqual([0, 0, 0, 50, 0, 0]);
  });

  it("caps an absurd stock balance at what the database can hold", () => {
    const { inventory } = buildFacts({ sales: [], purchases: [], parts, balances: [{ PARTNAME: "LAMP", TBALANCE: 9_132_539_577 }] }, "2026-11");
    expect(inventory.at(-1)?.onHandUnits).toBe(2_147_483_647);
  });

  it("counts supplier invoices for non-stock items as costs, by ledger account", () => {
    const { finance } = buildFacts(
      {
        parts,
        balances: [],
        sales: [],
        purchases: [
          line(1, "2026-11-01", { PARTNAME: "RENT", DISPRICE: 5000, ACCDES: "Rent" }),
          line(2, "2026-11-15", { PARTNAME: "RENT", DISPRICE: 500, ACCDES: "Rent", DEBIT: "C" }),
          line(3, "2026-11-20", { PARTNAME: null, DISPRICE: 120.5, ACCDES: null }),
          line(4, "2026-11-21", { PARTNAME: "LAMP", DISPRICE: 900, ACCDES: "Purchases" }), // stock, not a cost
          line(5, "2025-01-01", { PARTNAME: "RENT", DISPRICE: 5000, ACCDES: "Rent" }), // too old
        ],
      },
      "2026-11",
    );
    expect(finance).toEqual([
      { month: "2026-11", category: "Rent", amount: 450000, behavior: "fixed" },
      { month: "2026-11", category: "Unspecified", amount: 12050, behavior: "fixed" },
    ]);
  });
});

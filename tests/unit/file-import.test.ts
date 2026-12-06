import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import { CATEGORIES } from "@/domain/types";
import { FIELDS, ImportError, detectCategory, detectDayFirst, parseFile, parseMonth, suggestMapping, templateCsv, validateRows } from "@/integrations/file-import";

/** Smallest valid .xlsx: an uncompressed zip of five XML parts, one sheet with inline strings and numbers. */
function tinyXlsx(rows: (string | number)[][]): Buffer {
  const col = (i: number) => String.fromCharCode(65 + i);
  const cell = (v: string | number, ref: string) =>
    typeof v === "number" ? `<c r="${ref}"><v>${v}</v></c>` : `<c r="${ref}" t="inlineStr"><is><t>${v}</t></is></c>`;
  const sheetData = rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => cell(v, `${col(ci)}${ri + 1}`)).join("")}</row>`).join("");
  const ns = "http://schemas.openxmlformats.org";
  const parts: Record<string, string> = {
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    "_rels/.rels": `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    "xl/worksheets/sheet1.xml": `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="${ns}/spreadsheetml/2006/main"><sheetData>${sheetData}</sheetData></worksheet>`,
  };
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(parts)) {
    const data = Buffer.from(text, "utf8");
    const nameBuf = Buffer.from(name, "utf8");
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBuf, data);
    centrals.push(central, nameBuf);
    offset += 30 + nameBuf.length + data.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(parts).length, 8);
  end.writeUInt16LE(Object.keys(parts).length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

describe("parseFile", () => {
  it("parses CSV with a BOM, quoted commas and blank lines", async () => {
    const csv = '﻿Date,Platform,Amount Spent\n2026-10,"Meta, Inc.","1,234.56"\n\n2026-11,Google Ads,99\n';
    expect(await parseFile("ads.csv", Buffer.from(csv))).toEqual({
      headers: ["Date", "Platform", "Amount Spent"],
      rows: [
        ["2026-10", "Meta, Inc.", "1,234.56"],
        ["2026-11", "Google Ads", "99"],
      ],
    });
  });

  it("parses a minimal XLSX", async () => {
    const bytes = tinyXlsx([["Month", "Category", "Amount"], ["2026-10", "Payroll", 19000.5], ["2026-11", "Rent", 4500]]);
    const table = await parseFile("finance.xlsx", bytes);
    expect(table.headers).toEqual(["Month", "Category", "Amount"]);
    expect(table.rows).toEqual([
      ["2026-10", "Payroll", "19000.5"],
      ["2026-11", "Rent", "4500"],
    ]);
  });

  it("rejects unsupported and empty files", async () => {
    await expect(parseFile("x.pdf", Buffer.from("a"))).rejects.toMatchObject({ code: "unsupported_file" });
    await expect(parseFile("x.csv", Buffer.from("\n\n"))).rejects.toBeInstanceOf(ImportError);
  });
});

describe("suggestMapping", () => {
  it("maps common ad-platform headers", () => {
    const m = suggestMapping("marketing", ["Date", "Platform", "Amount Spent", "Link Clicks", "Purchases", "Purchase Value"]);
    expect(m).toEqual({ month: 0, channel: 1, spend: 2, clicks: 3, attributedOrders: 4, attributedRevenue: 5, newCustomers: null });
  });

  it("ignores case and punctuation, and uses each column once", () => {
    const m = suggestMapping("inventory", ["SKU", "on_hand", "Unit-Cost", "Unit Price", "Units Sold", "Cost"]);
    expect(m).toMatchObject({ sku: 0, onHandUnits: 1, unitCost: 2, unitPrice: 3, unitsSold: 4 });
  });
});

describe("parseMonth", () => {
  it.each([
    ["2026-10", "2026-10"],
    ["2026/3", "2026-03"],
    ["2026-10-15", "2026-10"],
    ["10/2026", "2026-10"],
    ["3/15/2026", "2026-03"],
    ["2026-13", null],
    ["October", null],
    ["1999-01", null],
  ])("%s → %s", (raw, month) => expect(parseMonth(raw)).toBe(month));
});

describe("validateRows", () => {
  const headers = ["Date", "Platform", "Amount Spent", "Clicks"];
  const mapping = suggestMapping("marketing", headers);

  it("converts money to cents and fills optional defaults", () => {
    const { records, errors } = validateRows("marketing", { headers, rows: [["2026-10", "Meta Ads", "$1,234.56", "1,200"]] }, mapping);
    expect(errors).toEqual([]);
    expect(records).toEqual([{ month: "2026-10", channel: "Meta Ads", spend: 123456, clicks: 1200, attributedOrders: 0, attributedRevenue: 0, newCustomers: 0 }]);
  });

  it("reports row-level errors and skips bad rows", () => {
    const rows = [
      ["Oct", "Meta Ads", "10", "1"],
      ["2026-10", "Meta Ads", "abc", "1"],
      ["2026-10", "", "10", "1"],
      ["2026-10", "Google Ads", "10", "-3"],
      ["2026-11", "Google Ads", "10", ""],
    ];
    const { records, errors } = validateRows("marketing", { headers, rows }, mapping);
    expect(errors).toEqual([
      { row: 1, field: "month", code: "not_month", value: "Oct" },
      { row: 2, field: "spend", code: "not_amount", value: "abc" },
      { row: 3, field: "channel", code: "empty", value: "" },
      { row: 4, field: "clicks", code: "not_whole_number", value: "-3" },
    ]);
    expect(records).toHaveLength(1);
  });

  it("asks for missing required columns", () => {
    const { records, errors } = validateRows("marketing", { headers: ["Date"], rows: [["2026-10"]] }, suggestMapping("marketing", ["Date"]));
    expect(records).toEqual([]);
    expect(errors).toEqual([{ row: 0, field: "columns", code: "missing_columns", value: "channel,spend" }]);
  });
});

describe("templateCsv", () => {
  for (const category of CATEGORIES)
    it(`${category} template round-trips with zero errors`, async () => {
      const table = await parseFile(`${category}.csv`, Buffer.from(templateCsv(category)));
      const mapping = suggestMapping(category, table.headers);
      for (const f of FIELDS[category]) expect(mapping[f.key], f.key).not.toBeNull();
      const { records, errors } = validateRows(category, table, mapping);
      expect(errors).toEqual([]);
      expect(records).toHaveLength(2);
    });
});

describe("day-first dates", () => {
  it("reads a short date by the given order", () => {
    expect(parseMonth("01/10/2026")).toBe("2026-01");
    expect(parseMonth("01/10/2026", true)).toBe("2026-10");
    expect(parseMonth("01.10.2026", true)).toBe("2026-10");
    expect(parseMonth("2026-10-01", true)).toBe("2026-10"); // year-first is never ambiguous
  });

  it("lets one clear date decide the order for the whole column", () => {
    expect(detectDayFirst(["01/10/2026", "25/10/2026"], false)).toBe(true);
    expect(detectDayFirst(["10/01/2026", "10/25/2026"], true)).toBe(false);
    expect(detectDayFirst(["01/10/2026", "02/10/2026"], true)).toBe(true);
    expect(detectDayFirst(["01/10/2026", "02/10/2026"], false)).toBe(false);
  });

  it("puts every row of a day-first file in the right month", () => {
    const table = { headers: ["Date", "Category", "Amount"], rows: [["01/10/2026", "Rent", "100"], ["25/10/2026", "Payroll", "200"]] };
    const { records, errors } = validateRows("finance", table, suggestMapping("finance", table.headers));
    expect(errors).toEqual([]);
    expect(records.map((r) => r.month)).toEqual(["2026-10", "2026-10"]);
  });
});

describe("detectCategory", () => {
  it("recognises each template by its own column names", () => {
    for (const category of CATEGORIES) expect(detectCategory(templateCsv(category).split("\n")[0].split(","))).toBe(category);
  });

  it("recognises common export headers, in English and Hebrew", () => {
    expect(detectCategory(["Date", "Platform", "Amount Spent", "Link Clicks"])).toBe("marketing");
    expect(detectCategory(["Month", "Channel", "Orders", "Revenue", "Cost", "Discounts"])).toBe("sales");
    expect(detectCategory(["חודש", "סעיף", "סכום"])).toBe("finance");
    expect(detectCategory(["תאריך", 'מק"ט', "מלאי", "עלות ליחידה", "מחיר ליחידה", "יחידות שנמכרו"])).toBe("inventory");
  });

  it("gives no answer when the columns don't say", () => {
    expect(detectCategory(["a", "b", "c"])).toBeNull();
    expect(detectCategory(["Month", "Name", "Notes"])).toBeNull();
  });
});

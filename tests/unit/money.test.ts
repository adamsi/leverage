import { describe, expect, it } from "vitest";
import { formatMoney, formatPercent, formatQuantity, toCents } from "@/domain/money";

describe("toCents", () => {
  it.each([
    ["1,234.56", 123456],
    ["$99", 9900],
    ["12.5", 1250],
    ["-40.10", -4010],
    ["0", 0],
    [12.345, 1235],
  ] as const)("parses %s", (input, cents) => expect(toCents(input)).toBe(cents));

  it.each(["abc", "", "-", ".", Number.NaN, Number.POSITIVE_INFINITY])("rejects %s", (input) => expect(toCents(input)).toBeNull());
});

describe("formatting", () => {
  it("formats money", () => {
    expect(formatMoney(123456, "USD")).toBe("$1,235");
    expect(formatMoney(123456, "USD", { cents: true })).toBe("$1,234.56");
    expect(formatMoney(2_540_000, "USD", { compact: true })).toBe("$25.4K");
    expect(formatMoney(500_000, "USD", { compact: true })).toBe("$5,000");
    expect(formatMoney(123456, "EUR")).toBe("€1,235");
  });

  it("formats percent and quantities", () => {
    expect(formatPercent(0.256)).toBe("26%");
    expect(formatPercent(0.256, 1)).toBe("25.6%");
    expect(formatQuantity({ value: 450, unit: "money" }, "USD")).toBe("$4.50");
    expect(formatQuantity({ value: 400, unit: "money" }, "USD")).toBe("$4");
    expect(formatQuantity({ value: 0.085, unit: "percent" }, "USD")).toBe("8.5%");
    expect(formatQuantity({ value: 0.28, unit: "percent" }, "USD")).toBe("28%");
    expect(formatQuantity({ value: 3.21, unit: "ratio" }, "USD")).toBe("3.2x");
    expect(formatQuantity({ value: 44.6, unit: "days" }, "USD")).toBe("45 days");
    expect(formatQuantity({ value: 1234, unit: "count" }, "USD")).toBe("1,234");
  });
});

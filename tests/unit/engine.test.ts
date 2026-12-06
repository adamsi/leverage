import { describe, expect, it } from "vitest";
import { runEngine } from "@/engine";
import { PROFILES } from "@/engine/profiles";
import { generateSimulated } from "@/integrations/simulated";
import type { Calculation, Datasets, Finding } from "@/domain/types";
import { renderMsg } from "@/i18n/engine";

const retail = PROFILES.retail_ecommerce;
const services = PROFILES.professional_services;
const retailData = () => generateSimulated("retail_ecommerce", 42, "2026-11");
const byAnalyzer = (fs: Finding[], a: Finding["analyzer"]) => fs.find((f) => f.analyzer === a);
const resultOf = (f: Finding, labelStart: string): Calculation => f.calculations.find((c) => renderMsg(c.label, "en", "USD").startsWith(labelStart))!;

describe("engine golden results (retail, seed 42, ending 2026-11)", () => {
  const result = runEngine(retailData(), retail);

  it("finds exactly the six planted opportunities (three money, three non-money)", () => {
    expect(result.findings.map((f) => f.key)).toEqual([
      "ad_spend:Meta Ads",
      "inventory:portfolio",
      "ops_cost:small_orders",
      "retention:repeat_share",
      "growth:Apparel",
      "returns:Footwear",
    ]);
    expect(result.coverage.every((c) => c.status === "finding")).toBe(true);
    expect(result.findings.map((f) => f.kind)).toEqual(["money", "operations", "money", "customers", "growth", "customers"]);
  });

  it("non-money opportunities lead with their own unit and carry no money estimate", () => {
    for (const a of ["growth", "returns"] as const) {
      const f = byAnalyzer(result.findings, a)!;
      expect(f.headline.unit).toBe("percent");
      expect(f.impact).toEqual({ monthly: 0, low: 0, high: 0 });
    }
    expect(byAnalyzer(result.findings, "growth")!.headline.value).toBeCloseTo(0.2703, 3);
    expect(byAnalyzer(result.findings, "returns")!.headline.value).toBeCloseTo(0.2387, 3);
    expect(byAnalyzer(result.findings, "retention")!.headline.value).toBeCloseTo(0.0745, 3);
  });

  it("produces exact impact numbers (change these only on purpose)", () => {
    const impacts = Object.fromEntries(result.findings.map((f) => [f.analyzer, f.impact]));
    expect(impacts).toEqual({
      ad_spend: { monthly: 500064, low: 395724, high: 604404 },
      inventory: { monthly: 790486, low: 293829, high: 937400 },
      ops_cost: { monthly: 303356, low: 281231, high: 318105 },
      retention: { monthly: 213282, low: 127969, high: 298595 },
      growth: { monthly: 0, low: 0, high: 0 },
      returns: { monthly: 0, low: 0, high: 0 },
    });
  });

  it("produces exact overview metrics", () => {
    expect(result.metrics).toMatchObject({ month: "2026-11", revenue: 18551991, operatingProfit: 1257166 });
    expect(result.metrics.previous).toMatchObject({ revenue: 17597573, operatingProfit: 1041922 });
    expect(result.metrics.trend).toHaveLength(12);
  });

  it("every finding is explained and its range is ordered", () => {
    for (const f of result.findings) {
      expect(f.calculations.length).toBeGreaterThanOrEqual(1);
      expect(f.assumptions.length).toBeGreaterThanOrEqual(1);
      expect(f.limitations.length).toBeGreaterThanOrEqual(1);
      expect(f.impact.low).toBeLessThanOrEqual(f.impact.monthly);
      expect(f.impact.monthly).toBeLessThanOrEqual(f.impact.high);
      if (f.impact.monthly > 0) {
        expect(f.calculations.at(-1)!.result.value).toBe(f.impact.monthly);
        expect((f.facts.impact as { value: number }).value).toBe(f.impact.monthly);
      }
    }
  });

  it("ad_spend: the shown inputs recompute to the impact", () => {
    const f = byAnalyzer(result.findings, "ad_spend")!;
    const [revenue, cogs, shipping, fees, spend] = f.calculations[0].inputs.map((i) => i.value);
    expect(revenue - cogs - shipping - fees - spend).toBe(f.calculations[0].result.value);

    const cut = resultOf(f, "Loss removed");
    const [cutSpend, share, lossPerDollar] = cut.inputs.map((i) => i.value);
    expect(Math.round((cutSpend * share * lossPerDollar) / 100)).toBe(cut.result.value); // per-$1 values are in cents

    const move = resultOf(f, "Extra profit");
    const [moved, efficiency, returnPerDollar] = move.inputs.map((i) => i.value);
    expect(Math.round(moved * ((efficiency * returnPerDollar) / 100 - 1))).toBe(move.result.value);

    expect(cut.result.value + move.result.value).toBe(f.impact.monthly);
    expect(f.facts.better_channel).toBe("Email");
  });

  it("inventory: holding cost + recovered stockout profit = impact", () => {
    const f = byAnalyzer(result.findings, "inventory")!;
    const holding = resultOf(f, "Monthly cost of holding");
    expect(Math.round((holding.inputs[0].value * holding.inputs[1].value) / 12)).toBe(holding.result.value);
    const [h, lost, share] = f.calculations.at(-1)!.inputs.map((i) => i.value);
    expect(h + Math.round(lost * share)).toBe(f.impact.monthly);
  });

  it("retention: lost repeat orders × share won back × profit per order = impact", () => {
    const f = byAnalyzer(result.findings, "retention")!;
    const [lost, share, perOrder] = f.calculations.at(-1)!.inputs.map((i) => i.value);
    expect(Math.round(lost * share * perOrder)).toBe(f.impact.monthly);
  });

  it("ops_cost: kept × fee − lost × profit per order ≈ impact (within rounding of whole orders)", () => {
    const f = byAnalyzer(result.findings, "ops_cost")!;
    const [kept, fee, lost, profitPerOrder] = f.calculations.at(-1)!.inputs.map((i) => i.value);
    // Displayed order counts and profit per order are rounded; allow one order's worth of difference.
    expect(Math.abs(kept * fee - lost * profitPerOrder - f.impact.monthly)).toBeLessThanOrEqual(fee + Math.abs(profitPerOrder));
  });
});

describe("professional services profile", () => {
  const result = runEngine(generateSimulated("professional_services", 42, "2026-11"), services);

  it("skips inventory with a reason, still finds ad and ops opportunities", () => {
    const inv = result.coverage.find((c) => c.analyzer === "inventory")!;
    expect(inv.status).toBe("not_applicable");
    expect(renderMsg(inv.reason, "en", "USD")).toMatch(/professional services/);
    expect(renderMsg(inv.reason, "he", "ILS")).toMatch(/שירותים מקצועיים/);
    expect(result.findings.map((f) => f.key)).toEqual(["ad_spend:LinkedIn Ads", "ops_cost:small_orders", "retention:repeat_share", "growth:Advisory"]);
  });

  it("even with inventory rows present, inventory stays not applicable", () => {
    const r = runEngine({ ...generateSimulated("professional_services", 42, "2026-11"), inventory: retailData().inventory }, services);
    expect(r.coverage.find((c) => c.analyzer === "inventory")!.status).toBe("not_applicable");
  });
});

describe("perturbations: remove the planted pattern and the finding goes away", () => {
  it("Meta Ads with Google Ads-level returns and discounts is no longer the losing channel", () => {
    const d = retailData();
    d.sales = d.sales.map((r) =>
      r.channel === "Meta Ads"
        ? { ...r, discounts: Math.round(r.grossRevenue * 0.05), returnsAmount: Math.round(r.grossRevenue * 0.08), returnedOrders: Math.round(r.orders * 0.08), cogs: Math.round(r.grossRevenue * 0.45 * 0.96) }
        : r,
    );
    const ad = byAnalyzer(runEngine(d, retail).findings, "ad_spend");
    expect(ad?.subject).not.toBe("Meta Ads");
  });

  it("no stockouts and stock at target → no inventory finding", () => {
    const d = retailData();
    d.inventory = d.inventory.map((r) => ({ ...r, stockoutDays: 0, onHandUnits: Math.round(((retail.inventory.targetCoverDays + r.leadTimeDays) * r.unitsSold) / 30) }));
    const r = runEngine(d, retail);
    expect(byAnalyzer(r.findings, "inventory")).toBeUndefined();
    expect(r.coverage.find((c) => c.analyzer === "inventory")!.status).toBe("no_issue");
  });

  it("small orders with the same margin as regular orders → no ops finding", () => {
    const d = retailData();
    const regular = d.sales.filter((r) => r.orderSize === "regular");
    d.sales = [...regular, ...regular.map((r) => ({ ...r, orderSize: "small" as const }))];
    expect(byAnalyzer(runEngine(d, retail).findings, "ops_cost")).toBeUndefined();
  });

  it("empty datasets → no findings, no crash, zero metrics", () => {
    const empty: Datasets = { sales: [], marketing: [], inventory: [], finance: [] };
    const r = runEngine(empty, retail);
    expect(r.findings).toEqual([]);
    for (const c of r.coverage) expect(["not_applicable", "no_issue"]).toContain(c.status);
    expect(r.metrics).toEqual({ month: null, revenue: 0, operatingProfit: 0, margin: 0, previous: null, trend: [] });
  });

  it("one month of history gives lower confidence than twelve", () => {
    const full = runEngine(retailData(), retail).findings;
    const single = runEngine(generateSimulated("retail_ecommerce", 42, "2026-11", 1), retail).findings;
    expect(single.length).toBeGreaterThan(0);
    for (const f of single) {
      expect(["low", "medium"]).toContain(f.confidence.level);
      expect(f.confidence.score).toBeLessThan(byAnalyzer(full, f.analyzer)!.confidence.score);
    }
  });
});

describe("generator determinism", () => {
  it("same arguments → identical data", () => expect(retailData()).toEqual(retailData()));
  it("different seed → different data", () => expect(generateSimulated("retail_ecommerce", 43, "2026-11")).not.toEqual(retailData()));
  it("covers 12 months ending at endMonth", () => {
    const months = [...new Set(retailData().sales.map((r) => r.month))].sort();
    expect(months).toHaveLength(12);
    expect(months[0]).toBe("2025-12");
    expect(months.at(-1)).toBe("2026-11");
  });
  it("professional services has no inventory rows", () => expect(generateSimulated("professional_services", 42, "2026-11").inventory).toEqual([]));
});

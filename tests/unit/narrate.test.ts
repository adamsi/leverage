import { afterEach, describe, expect, it, vi } from "vitest";
import { findingHash, narrate, type NarrationCache } from "@/ai/narrate";
import { templateNarrative } from "@/ai/templates";
import { runEngine } from "@/engine";
import { PROFILES } from "@/engine/profiles";
import { generateSimulated } from "@/integrations/simulated";
import type { Narrative, Quantity } from "@/domain/types";
import { formatQuantity } from "@/domain/money";

// Any attempt to reach OpenAI fails loudly, so these tests can never hit the network.
const openaiCalls = vi.hoisted(() => ({ count: 0 }));
vi.mock("openai", () => ({
  default: class {
    constructor() {
      openaiCalls.count++;
      throw new Error("OpenAI must not be called in tests");
    }
  },
}));

const finding = runEngine(generateSimulated("retail_ecommerce", 42, "2026-11"), PROFILES.retail_ecommerce).findings[0];
const ctxBase = { profileLabel: "Retail & e-commerce", currency: "USD" };
const cacheReturning = (value: unknown) => {
  const get = vi.fn<NarrationCache["get"]>().mockResolvedValue(value);
  return { get, set: vi.fn<NarrationCache["set"]>().mockResolvedValue() };
};
const goodNarrative: Narrative = {
  title: "Shift budget away from Meta Ads",
  // Numbers come from the finding's facts, as a real AI answer must.
  problem: `Meta Ads shows a ${formatQuantity(finding.facts.roas as Quantity, "USD")} ROAS but loses money after returns and discounts.`,
  rootCause: `${formatQuantity(finding.facts.return_rate as Quantity, "USD")} of its revenue comes back as returns, which ROAS never sees.`,
  recommendedAction: "Cut Meta Ads spend in steps and move part of it to Email.",
};

afterEach(() => {
  vi.unstubAllEnvs();
  openaiCalls.count = 0;
});

describe("narrate", () => {
  it("uses the template when there is no API key", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const cache = cacheReturning(goodNarrative);
    const r = await narrate(finding, { ...ctxBase, enabled: true, cache });
    expect(r).toEqual({ source: "template", narrative: templateNarrative(finding, "USD") });
    expect(cache.get).not.toHaveBeenCalled();
  });

  it("uses the template when AI is disabled, even with a key", async () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test");
    const r = await narrate(finding, { ...ctxBase, enabled: false, cache: cacheReturning(goodNarrative) });
    expect(r.source).toBe("template");
  });

  it("returns a cached, guard-passing narrative as AI without calling OpenAI", async () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test");
    const cache = cacheReturning(goodNarrative);
    const r = await narrate(finding, { ...ctxBase, enabled: true, cache });
    expect(r).toEqual({ source: "ai", narrative: goodNarrative });
    expect(cache.get).toHaveBeenCalledWith(findingHash(finding, ctxBase.profileLabel, "USD"));
    expect(openaiCalls.count).toBe(0);
  });

  it("ignores a cached narrative with an invented number and falls back to the template", async () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const bad = { ...goodNarrative, recommendedAction: "Cut Meta Ads and save $9,999 a month." };
    const cache = cacheReturning(bad);
    const r = await narrate(finding, { ...ctxBase, enabled: true, cache });
    expect(r.source).toBe("template");
    expect(cache.set).not.toHaveBeenCalled();
  });
});

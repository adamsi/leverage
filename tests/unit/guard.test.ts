import { describe, expect, it } from "vitest";
import { findInventedNumbers, narrativePassesGuard } from "@/ai/guard";
import { templateNarrative } from "@/ai/templates";
import { runEngine } from "@/engine";
import { PROFILES, type ProfileId } from "@/engine/profiles";
import { generateSimulated } from "@/integrations/simulated";

const findingsFor = (p: ProfileId) => runEngine(generateSimulated(p, 42, "2026-11"), PROFILES[p]).findings;
const retailAd = () => findingsFor("retail_ecommerce").find((f) => f.analyzer === "ad_spend")!;

describe("numeric guard", () => {
  for (const profile of ["retail_ecommerce", "professional_services"] as const)
    for (const currency of ["USD", "EUR"])
      it(`template narratives pass the guard (${profile}, ${currency})`, () => {
        const findings = findingsFor(profile);
        expect(findings.length).toBeGreaterThan(0);
        for (const f of findings) {
          const n = templateNarrative(f, currency);
          const all = [n.title, n.problem, n.rootCause, n.recommendedAction].join(" ");
          expect(findInventedNumbers(all, f.facts), `${f.key}: ${all}`).toEqual([]);
          expect(narrativePassesGuard(n, f.facts)).toBe(true);
        }
      });

  it("rejects an invented number", () => {
    const f = retailAd();
    const n = { ...templateNarrative(f, "USD"), recommendedAction: "Cut Meta Ads now and save $9,999 every month." };
    expect(findInventedNumbers(n.recommendedAction, f.facts)).toEqual(["9,999"]);
    expect(narrativePassesGuard(n, f.facts)).toBe(false);
  });

  it("accepts k shorthand that matches a fact", () => {
    const f = retailAd(); // impact 500064 cents ≈ $5.0k, high estimate ≈ $6.3k
    expect(findInventedNumbers("This could add about $5.0k a month, roughly 5k at best.", f.facts)).toEqual([]);
    expect(findInventedNumbers("This could add about $7.1k a month.", f.facts)).toEqual(["7.1k"]);
    expect(findInventedNumbers("ROAS of 5.9x looks healthy.", f.facts)).toEqual([]);
  });
});

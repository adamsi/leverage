import { describe, expect, it } from "vitest";
import { runEngine } from "@/engine";
import { PROFILES, type ProfileId } from "@/engine/profiles";
import { generateSimulated } from "@/integrations/simulated";
import { narrativePassesGuard } from "@/ai/guard";
import { templateNarrative } from "@/ai/templates";
import { renderMsg } from "@/i18n/engine";
import type { Finding, Msg } from "@/domain/types";

const findingsFor = (id: ProfileId) => runEngine(generateSimulated(id, 42, "2026-11"), PROFILES[id]).findings;

/** Every Msg inside a finding, so we can check each renders in each language. */
function msgsOf(f: Finding): Msg[] {
  return [
    ...f.calculations.flatMap((c) => [c.label, c.formula, c.result.label, ...c.inputs.map((i) => i.label)]),
    f.chart.title,
    ...f.chart.points.map((p) => p.label),
    ...f.assumptions,
    ...f.limitations,
    ...f.confidence.drivers,
    f.risk.reason,
    ...f.areas.map((a) => ({ key: `area.${a}` })),
  ];
}

describe("engine text in Hebrew and English", () => {
  for (const id of ["retail_ecommerce", "professional_services"] as ProfileId[]) {
    it(`renders every message for ${id} without falling back to a raw key`, () => {
      for (const f of findingsFor(id))
        for (const m of msgsOf(f))
          for (const locale of ["he", "en"] as const) {
            const text = renderMsg(m, locale, locale === "he" ? "ILS" : "USD");
            expect(text).not.toBe(m.key);
            expect(text.length).toBeGreaterThan(0);
          }
    });

    it(`Hebrew standard explanations for ${id} pass the number check and are in Hebrew`, () => {
      for (const f of findingsFor(id)) {
        const n = templateNarrative(f, "ILS", "he");
        expect(narrativePassesGuard(n, f.facts)).toBe(true);
        expect(n.problem).toMatch(/[֐-׿]/);
        if (f.kind === "money") expect(n.problem).toContain("₪");
      }
    });
  }
});

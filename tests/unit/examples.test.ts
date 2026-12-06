import { describe, expect, it } from "vitest";
import { EXAMPLES, checkExample, exampleCategories, exampleData } from "@/integrations/examples";
import { runEngine } from "@/engine";
import { PROFILES } from "@/engine/profiles";

describe("example businesses", () => {
  it("there are three, each a different business", () => {
    expect(EXAMPLES).toHaveLength(3);
    expect(new Set(EXAMPLES.map((e) => e.id)).size).toBe(3);
    expect(new Set(EXAMPLES.map((e) => e.currency)).size).toBe(3);
    expect(new Set(EXAMPLES.map((e) => JSON.stringify(exampleData(e, "2026-11").sales[0]))).size).toBe(3);
  });

  for (const ex of EXAMPLES) {
    it(`${ex.name}: every file imports cleanly and the analysis finds something`, async () => {
      const { files, result } = await checkExample(ex, "2026-11");
      expect(files).toHaveLength(exampleCategories(ex).length * 2);
      for (const f of files) {
        expect(f.errors, `${f.category}.${f.format}`).toEqual([]);
        expect(f.accepted).toBe(f.rows);
        expect(f.rows).toBeGreaterThan(0);
        expect(f.months).toBe(12);
      }
      expect(result.findings.length).toBeGreaterThanOrEqual(3);
      // What comes out of the files is what went in: same findings as analysing the rows directly.
      const direct = runEngine(exampleData(ex, "2026-11"), PROFILES[ex.profile]);
      expect(result.findings.map((f) => [f.key, f.impact.monthly])).toEqual(direct.findings.map((f) => [f.key, f.impact.monthly]));
    });
  }
});

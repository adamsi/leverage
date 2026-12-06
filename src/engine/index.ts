import type { AnalyzerId, CoverageItem, Datasets, EngineResult, Finding } from "@/domain/types";
import type { IndustryProfile } from "./profiles";
import { computeMetrics } from "./metrics";
import { analyzeAdSpend } from "./analyzers/ad-spend";
import { analyzeInventory } from "./analyzers/inventory";
import { analyzeOpsCost } from "./analyzers/ops-cost";
import { analyzeRetention } from "./analyzers/retention";
import { analyzeGrowth } from "./analyzers/growth";
import { analyzeReturns } from "./analyzers/returns";
import type { AnalyzerOutcome } from "./analyzers/types";

const ANALYZERS: Record<AnalyzerId, (d: Datasets, p: IndustryProfile) => AnalyzerOutcome> = {
  ad_spend: analyzeAdSpend,
  inventory: analyzeInventory,
  ops_cost: analyzeOpsCost,
  retention: analyzeRetention,
  growth: analyzeGrowth,
  returns: analyzeReturns,
};

/** Pure and deterministic: the same datasets and profile always give the same result. */
export function runEngine(d: Datasets, profile: IndustryProfile): EngineResult {
  const findings: Finding[] = [];
  const coverage: CoverageItem[] = [];
  for (const id of Object.keys(ANALYZERS) as AnalyzerId[]) {
    const out = ANALYZERS[id](d, profile);
    if (out.status === "finding") {
      findings.push(out.finding);
      coverage.push({ analyzer: id, status: "finding", reason: { key: "cov.found" } });
    } else coverage.push({ analyzer: id, status: out.status, reason: out.reason });
  }
  return { metrics: computeMetrics(d), findings, coverage };
}

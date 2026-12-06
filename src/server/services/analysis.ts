import "server-only";
import { runEngine } from "@/engine";
import { ENGINE_VERSION } from "@/engine/common";
import { getProfile } from "@/engine/profiles";
import { narrate } from "@/ai/narrate";
import type { LocalizedNarratives } from "@/domain/types";
import type { Org } from "../stores/org";
import { loadDatasets } from "../stores/data";
import { finishAnalysis, narrationCache, startAnalysis } from "../stores/analysis";
import { markUndetected, upsertOpportunity } from "../stores/opportunities";

/**
 * The core loop: load facts (one data mode) → pure engine → AI words with template fallback →
 * upsert opportunities by key. The run row always ends succeeded or failed with a reason.
 */
export async function runAnalysis(org: Org): Promise<{ ok: true; findings: number } | { ok: false; error: string }> {
  const runId = await startAnalysis(org.id, org.dataMode, ENGINE_VERSION);
  try {
    const profile = getProfile(org.industryProfile);
    const datasets = await loadDatasets(org.id, org.dataMode);
    const result = runEngine(datasets, profile);
    // Explanations are written for every language up front, so switching language never needs a re-run.
    const narrated = await Promise.all(
      result.findings.map(async (f): Promise<LocalizedNarratives> => {
        const ctx = { profileLabel: profile.label, currency: org.currency, enabled: org.aiEnabled, cache: narrationCache };
        const [he, en] = await Promise.all([narrate(f, { ...ctx, locale: "he" }), narrate(f, { ...ctx, locale: "en" })]);
        return { he: { ...he.narrative, source: he.source }, en: { ...en.narrative, source: en.source } };
      }),
    );
    for (const [i, f] of result.findings.entries()) await upsertOpportunity(org.id, runId, org.dataMode, org.currency, f, narrated[i]);
    await markUndetected(org.id, org.dataMode, runId);
    await finishAnalysis(org.id, runId, { findingsCount: result.findings.length, result: { metrics: result.metrics, coverage: result.coverage } });
    console.info(`[analysis] org=${org.id} mode=${org.dataMode} findings=${result.findings.length}`);
    return { ok: true, findings: result.findings.length };
  } catch (err) {
    const error = (err as Error).message || "Unknown error";
    console.error(`[analysis] org=${org.id} failed:`, error);
    await finishAnalysis(org.id, runId, { error });
    return { ok: false, error };
  }
}

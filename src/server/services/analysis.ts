import "server-only";
import { runEngine } from "@/engine";
import { ENGINE_VERSION } from "@/engine/common";
import { getProfile } from "@/engine/profiles";
import { narrate } from "@/ai/narrate";
import type { LocalizedNarratives } from "@/domain/types";
import type { Org } from "../stores/org";
import { loadDatasets } from "../stores/data";
import { failAnalysis, narrationCache, saveAnalysis, startAnalysis } from "../stores/analysis";

/**
 * The core loop: load facts (one data mode) → pure engine → AI words with template fallback →
 * save everything in one transaction. The run row always ends succeeded or failed with a reason.
 * Callers show a translated message; the real error is only logged and stored on the run.
 */
export async function runAnalysis(org: Org): Promise<{ ok: true; findings: number } | { ok: false }> {
  const t0 = Date.now();
  const runId = await startAnalysis(org.id, org.dataMode, ENGINE_VERSION);
  const log = (extra: object) => ({ event: "analysis", org: org.id, run: runId, mode: org.dataMode, ms: Date.now() - t0, ...extra });
  try {
    const profile = getProfile(org.industryProfile);
    const datasets = await loadDatasets(org.id, org.dataMode);
    const result = runEngine(datasets, profile);
    // Explanations are written for every language up front, so switching language never needs a re-run.
    const items = await Promise.all(
      result.findings.map(async (finding) => {
        const ctx = { profileLabel: profile.label, currency: org.currency, enabled: org.aiEnabled, cache: narrationCache };
        const [he, en] = await Promise.all([narrate(finding, { ...ctx, locale: "he" }), narrate(finding, { ...ctx, locale: "en" })]);
        const narrative: LocalizedNarratives = { he: { ...he.narrative, source: he.source }, en: { ...en.narrative, source: en.source } };
        return { finding, narrative };
      }),
    );
    const outcome = await saveAnalysis(org.id, runId, org.dataMode, org.currency, items, { metrics: result.metrics, coverage: result.coverage });
    const texts = items.flatMap((i) => [i.narrative.he.source, i.narrative.en.source]);
    console.info(JSON.stringify(log({ outcome, findings: items.length, aiTexts: texts.filter((s) => s === "ai").length, templateTexts: texts.filter((s) => s === "template").length })));
    return { ok: true, findings: items.length };
  } catch (err) {
    const error = (err as Error).message || "Unknown error";
    console.error(JSON.stringify(log({ outcome: "failed", error })));
    await failAnalysis(org.id, runId, error);
    return { ok: false };
  }
}

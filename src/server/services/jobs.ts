import "server-only";
import { claimStep, finishStep, hasWaitingStep, queueNightly } from "../stores/jobs";
import { getOrg } from "../stores/org";
import { runAnalysis } from "./analysis";
import { priorityConfigured, syncPriority } from "./priority";

/**
 * One request's worth of the nightly work: queue tonight's jobs, then run a single step.
 * A sync can take 40 seconds and an analysis 15, and a request ends at 60, so each is its own
 * step; the caller asks again while `more` is true. `error` is a code the data sources page
 * translates; the real reason is on the import or analysis run.
 */
export async function runNightlyStep(): Promise<{ ran: boolean; more: boolean }> {
  if (priorityConfigured()) await queueNightly();
  const job = await claimStep();
  if (!job) return { ran: false, more: false };
  const t0 = Date.now();
  let result: Parameters<typeof finishStep>[1];
  try {
    const org = await getOrg(job.orgId);
    if (!org) throw new Error("Business not found");
    if (job.step === "sync") {
      const res = await syncPriority(org);
      // Businesses still on demo data keep their demo analysis, as with "Sync now".
      result = !res.ok ? { status: "failed", error: res.code } : { status: org.dataMode === "real" ? "synced" : "succeeded", records: res.records };
    } else {
      const res = await runAnalysis(org);
      result = res.ok ? { status: "succeeded" } : { status: "failed", error: "analysis_failed" };
    }
  } catch (err) {
    result = { status: "failed", error: (err as Error).message || "Unknown error" };
  }
  await finishStep(job.id, result);
  const line = JSON.stringify({ event: "job", job: job.id, org: job.orgId, step: job.step, outcome: result.status, ms: Date.now() - t0, records: result.records, error: result.error });
  if (result.status === "failed") console.error(line);
  else console.info(line);
  return { ran: true, more: await hasWaitingStep() };
}

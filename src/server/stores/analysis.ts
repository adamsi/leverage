import "server-only";
import type { CoverageItem, DataMode, OverviewMetrics } from "@/domain/types";
import type { NarrationCache } from "@/ai/narrate";
import { db } from "../db";

export interface AnalysisRun {
  id: string;
  dataMode: DataMode;
  status: "running" | "succeeded" | "failed";
  startedAt: Date;
  finishedAt: Date | null;
  findingsCount: number;
  result: { metrics: OverviewMetrics; coverage: CoverageItem[] } | null;
  error: string | null;
}

export async function startAnalysis(orgId: string, mode: DataMode, engineVersion: string): Promise<string> {
  const [r] = await db()<{ id: string }[]>`
    insert into analysis_runs (org_id, data_mode, status, engine_version) values (${orgId}, ${mode}, 'running', ${engineVersion}) returning id`;
  return r.id;
}

export async function finishAnalysis(orgId: string, runId: string, out: { findingsCount: number; result: AnalysisRun["result"] } | { error: string }) {
  const sql = db();
  if ("error" in out)
    await sql`update analysis_runs set status = 'failed', finished_at = now(), error = ${out.error} where id = ${runId} and org_id = ${orgId}`;
  else
    await sql`update analysis_runs set status = 'succeeded', finished_at = now(), findings_count = ${out.findingsCount},
      result = ${sql.json(out.result as never)} where id = ${runId} and org_id = ${orgId}`;
}

/** Latest run for the org's current data mode, plus the latest successful one (whose numbers we show). */
export async function latestAnalysis(orgId: string, mode: DataMode) {
  const sql = db();
  const cols = sql`id, data_mode, status, started_at, finished_at, findings_count, result, error`;
  const [[last], [ok]] = await Promise.all([
    sql<AnalysisRun[]>`select ${cols} from analysis_runs where org_id = ${orgId} and data_mode = ${mode} order by started_at desc limit 1`,
    sql<AnalysisRun[]>`select ${cols} from analysis_runs where org_id = ${orgId} and data_mode = ${mode} and status = 'succeeded' order by started_at desc limit 1`,
  ]);
  return { last: last ?? null, lastSuccess: ok ?? null };
}

export const narrationCache: NarrationCache = {
  async get(hash) {
    const [r] = await db()<{ output: unknown }[]>`select output from narrations where finding_hash = ${hash}`;
    return r?.output ?? null;
  },
  async set(hash, model, output) {
    const sql = db();
    await sql`insert into narrations (finding_hash, model, output) values (${hash}, ${model}, ${sql.json(output as never)})
      on conflict (finding_hash) do nothing`;
  },
};

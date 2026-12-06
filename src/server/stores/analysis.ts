import "server-only";
import type { CoverageItem, DataMode, Finding, LocalizedNarratives, OverviewMetrics } from "@/domain/types";
import type { NarrationCache } from "@/ai/narrate";
import { db } from "../db";
import { markUndetected, upsertOpportunity } from "./opportunities";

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
  // A run whose server was stopped mid-way would stay "running" forever; close it out here.
  await db()`
    update analysis_runs set status = 'failed', finished_at = now(), error = 'Timed out'
    where org_id = ${orgId} and status = 'running' and started_at < now() - interval '5 minutes'`;
  const [r] = await db()<{ id: string }[]>`
    insert into analysis_runs (org_id, data_mode, status, engine_version) values (${orgId}, ${mode}, 'running', ${engineVersion}) returning id`;
  return r.id;
}

/** Simple per-business brake on the heavy actions: 10 analyses or 30 imports started in the last minute. */
export async function overLimit(orgId: string): Promise<boolean> {
  const [r] = await db()<{ over: boolean }[]>`
    select (select count(*) from analysis_runs where org_id = ${orgId} and started_at > now() - interval '1 minute') >= 10
        or (select count(*) from sync_runs where org_id = ${orgId} and started_at > now() - interval '1 minute') >= 30 as over`;
  return r.over;
}

export async function failAnalysis(orgId: string, runId: string, error: string) {
  await db()`update analysis_runs set status = 'failed', finished_at = now(), error = ${error} where id = ${runId} and org_id = ${orgId}`;
}

/**
 * Saves a finished run in one transaction, one org at a time (the lock is released at commit, so it
 * works through a transaction pooler). If a run that started later has already been saved, this
 * one steps aside and changes nothing: overlapping runs can never undo each other.
 */
export async function saveAnalysis(
  orgId: string,
  runId: string,
  mode: DataMode,
  currency: string,
  items: { finding: Finding; narrative: LocalizedNarratives }[],
  result: NonNullable<AnalysisRun["result"]>,
): Promise<"saved" | "superseded"> {
  return db().begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext(${orgId}))`;
    const [newer] = await tx`
      select 1 from analysis_runs
      where org_id = ${orgId} and data_mode = ${mode} and status = 'succeeded'
        and started_at > (select started_at from analysis_runs where id = ${runId})
      limit 1`;
    if (newer) {
      await tx`update analysis_runs set status = 'failed', finished_at = now(), error = 'Superseded by a newer run' where id = ${runId} and org_id = ${orgId}`;
      return "superseded";
    }
    for (const { finding, narrative } of items) await upsertOpportunity(tx, orgId, runId, mode, currency, finding, narrative);
    await markUndetected(tx, orgId, mode, runId);
    await tx`update analysis_runs set status = 'succeeded', finished_at = now(), findings_count = ${items.length},
      result = ${tx.json(result as never)} where id = ${runId} and org_id = ${orgId}`;
    return "saved";
  });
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

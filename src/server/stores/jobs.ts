import "server-only";
import { db } from "../db";

export type JobStatus = "pending" | "syncing" | "synced" | "analyzing" | "succeeded" | "failed";

export interface JobRow {
  status: JobStatus;
  createdAt: Date;
  finishedAt: Date | null;
  records: number;
  error: string | null;
}

/**
 * Tonight's jobs: one per business whose Priority login still works. Running it again the same
 * night adds nothing. Jobs an earlier night left unfinished (their request died) are closed first.
 */
export async function queueNightly() {
  const sql = db();
  await sql`update jobs set status = 'failed', finished_at = now(), error = 'Timed out'
    where status not in ('succeeded', 'failed') and run_on < current_date`;
  await sql`insert into jobs (org_id, kind, run_on)
    select org_id, 'priority_sync', current_date from priority_connections where not sync_paused
    on conflict (org_id, kind, run_on) do nothing`;
}

/** Takes the next piece of work, if any: a job's sync, or the analysis of a job already synced. Two callers never get the same one. */
export async function claimStep(): Promise<{ id: string; orgId: string; step: "sync" | "analysis" } | null> {
  const [job] = await db()<{ id: string; orgId: string; status: JobStatus }[]>`
    update jobs set status = case when status = 'pending' then 'syncing' else 'analyzing' end, started_at = coalesce(started_at, now())
    where id = (select id from jobs where status in ('pending', 'synced') order by created_at, id limit 1 for update skip locked)
    returning id, org_id, status`;
  return job ? { id: job.id, orgId: job.orgId, step: job.status === "syncing" ? "sync" : "analysis" } : null;
}

export async function finishStep(id: string, r: { status: "synced" | "succeeded" | "failed"; records?: number; error?: string }) {
  await db()`
    update jobs set status = ${r.status}, records = coalesce(${r.records ?? null}, records), error = ${r.error ?? null},
      finished_at = case when ${r.status} = 'synced' then null else now() end
    where id = ${id}`;
}

export async function hasWaitingStep(): Promise<boolean> {
  const [r] = await db()`select 1 from jobs where status in ('pending', 'synced') limit 1`;
  return Boolean(r);
}

/** The business's most recent nightly job, for the data sources page. */
export async function lastJob(orgId: string): Promise<JobRow | null> {
  const [job] = await db()<JobRow[]>`
    select status, created_at, finished_at, records, error from jobs where org_id = ${orgId} order by created_at desc limit 1`;
  return job ?? null;
}

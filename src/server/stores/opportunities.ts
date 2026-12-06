import "server-only";
import type { DataMode, Finding, Level, LocalizedNarratives, OpportunityStatus } from "@/domain/types";
import { db, type Tx } from "../db";

export interface Opportunity {
  id: string;
  key: string;
  dataMode: DataMode;
  analyzer: Finding["analyzer"];
  impactMonthly: number;
  impactLow: number;
  impactHigh: number;
  /** The monthly estimate when it was marked implemented; null until then. */
  impactAtImplementation: number | null;
  currency: string;
  confidenceScore: number;
  confidenceLevel: Level;
  riskLevel: Level;
  finding: Finding;
  narrative: LocalizedNarratives;
  status: OpportunityStatus;
  detected: boolean;
  implementedOn: string | null;
  updatedAt: Date;
}

export interface OpportunityEvent {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  at: Date;
  email: string | null;
}

export interface Outcome {
  id: string;
  opportunityId: string;
  month: string;
  actualImpact: number;
  note: string | null;
}

const COLS = `id, key, data_mode, analyzer, impact_monthly, impact_low, impact_high, impact_at_implementation, currency, confidence_score,
  confidence_level, risk_level, finding, narrative, status, detected,
  to_char(implemented_on, 'YYYY-MM-DD') as implemented_on, updated_at`;

/** Insert or refresh by stable key. Status, implementation date and outcomes are never reset. */
export async function upsertOpportunity(
  sql: Tx,
  orgId: string,
  runId: string,
  mode: DataMode,
  currency: string,
  f: Finding,
  narrative: LocalizedNarratives,
) {
  // narrative_source summarizes both languages: "ai" only when every language came from AI.
  const source = narrative.he.source === "ai" && narrative.en.source === "ai" ? "ai" : "template";
  await sql`
    insert into opportunities (org_id, key, data_mode, analyzer, impact_monthly, impact_low, impact_high, currency,
      confidence_score, confidence_level, risk_level, finding, narrative, narrative_source, detected, last_run_id)
    values (${orgId}, ${`${mode}:${f.key}`}, ${mode}, ${f.analyzer}, ${f.impact.monthly}, ${f.impact.low}, ${f.impact.high},
      ${currency}, ${f.confidence.score}, ${f.confidence.level}, ${f.risk.level}, ${sql.json(f as never)},
      ${sql.json(narrative as never)}, ${source}, true, ${runId})
    on conflict (org_id, key) do update set
      impact_monthly = excluded.impact_monthly, impact_low = excluded.impact_low, impact_high = excluded.impact_high,
      currency = excluded.currency, confidence_score = excluded.confidence_score, confidence_level = excluded.confidence_level,
      risk_level = excluded.risk_level, finding = excluded.finding, narrative = excluded.narrative,
      narrative_source = excluded.narrative_source, detected = true, last_run_id = excluded.last_run_id, updated_at = now()`;
}

export async function markUndetected(sql: Tx, orgId: string, mode: DataMode, runId: string) {
  await sql`
    update opportunities set detected = false, updated_at = now()
    where org_id = ${orgId} and data_mode = ${mode} and (last_run_id is distinct from ${runId}) and detected`;
}

export async function listOpportunities(orgId: string, mode: DataMode): Promise<Opportunity[]> {
  return db()<Opportunity[]>`
    select ${db().unsafe(COLS)} from opportunities
    where org_id = ${orgId} and data_mode = ${mode}
    order by detected desc, impact_monthly desc`;
}

export async function getOpportunity(orgId: string, id: string): Promise<Opportunity | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [o] = await db()<Opportunity[]>`select ${db().unsafe(COLS)} from opportunities where org_id = ${orgId} and id = ${id}`;
  return o ?? null;
}

export async function setStatus(
  orgId: string,
  id: string,
  userId: string,
  from: OpportunityStatus,
  to: OpportunityStatus,
  opts: { note?: string; implementedOn?: string | null },
): Promise<boolean> {
  return db().begin(async (tx) => {
    const res = await tx`
      update opportunities set status = ${to}, updated_at = now(),
        implemented_on = case when ${to} = 'implemented' then ${opts.implementedOn ?? null}::date
                              when ${to} = 'new' then null else implemented_on end,
        impact_at_implementation = case when ${to} = 'implemented' then impact_monthly
                                        when ${to} = 'new' then null else impact_at_implementation end
      where org_id = ${orgId} and id = ${id} and status = ${from}`;
    if (res.count === 0) return false; // changed concurrently
    await tx`
      insert into opportunity_events (org_id, opportunity_id, user_id, from_status, to_status, note)
      values (${orgId}, ${id}, ${userId}, ${from}, ${to}, ${opts.note ?? null})`;
    return true;
  });
}

export async function listEvents(orgId: string, opportunityId: string): Promise<OpportunityEvent[]> {
  return db()<OpportunityEvent[]>`
    select e.id, e.from_status, e.to_status, e.note, e.at, u.email
    from opportunity_events e left join users u on u.id = e.user_id
    where e.org_id = ${orgId} and e.opportunity_id = ${opportunityId} order by e.at desc`;
}

export async function listOutcomes(orgId: string, opportunityId?: string): Promise<Outcome[]> {
  const sql = db();
  return sql<Outcome[]>`
    select id, opportunity_id, to_char(month, 'YYYY-MM') as month, actual_impact, note from outcomes
    where org_id = ${orgId} ${opportunityId ? sql`and opportunity_id = ${opportunityId}` : sql``}
    order by month`;
}

export async function upsertOutcome(orgId: string, opportunityId: string, userId: string, month: string, actualImpact: number, note: string | null) {
  await db()`
    insert into outcomes (org_id, opportunity_id, month, actual_impact, note, recorded_by)
    values (${orgId}, ${opportunityId}, ${`${month}-01`}, ${actualImpact}, ${note}, ${userId})
    on conflict (opportunity_id, month) do update set actual_impact = excluded.actual_impact, note = excluded.note,
      recorded_by = excluded.recorded_by, at = now()`;
}

export async function deleteOutcome(orgId: string, outcomeId: string) {
  await db()`delete from outcomes where org_id = ${orgId} and id = ${outcomeId}`;
}

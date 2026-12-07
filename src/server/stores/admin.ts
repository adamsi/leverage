import "server-only";
import type { Category, DataMode } from "@/domain/types";
import { db } from "../db";
import type { SourceKind } from "./data";
import type { Role } from "./org";

/**
 * Read-only queries for the admin panel. The one place that reads across all businesses,
 * so every caller must have passed `requireAdmin()` first.
 */

export interface AdminOverview {
  users: number;
  newUsers7d: number;
  businesses: number;
  newBusinesses7d: number;
  realBusinesses: number;
  pendingInvites: number;
  analyses7d: number;
  analysesFailed7d: number;
  analysesRunning: number;
  imports7d: number;
  importsFailed7d: number;
  openOpportunities: number;
  implemented: number;
  aiTexts: number;
  templateTexts: number;
}

export async function adminOverview(): Promise<AdminOverview> {
  const [r] = await db()<AdminOverview[]>`
    select
      (select count(*)::int from users) as users,
      (select count(*)::int from users where created_at > now() - interval '7 days') as new_users_7d,
      (select count(*)::int from organizations) as businesses,
      (select count(*)::int from organizations where created_at > now() - interval '7 days') as new_businesses_7d,
      (select count(*)::int from organizations where data_mode = 'real') as real_businesses,
      (select count(*)::int from org_invites) as pending_invites,
      (select count(*)::int from analysis_runs where started_at > now() - interval '7 days') as analyses_7d,
      (select count(*)::int from analysis_runs where started_at > now() - interval '7 days' and status = 'failed') as analyses_failed_7d,
      (select count(*)::int from analysis_runs where status = 'running') as analyses_running,
      (select count(*)::int from sync_runs where started_at > now() - interval '7 days') as imports_7d,
      (select count(*)::int from sync_runs where started_at > now() - interval '7 days' and status = 'failed') as imports_failed_7d,
      (select count(*)::int from opportunities where detected and status in ('new', 'accepted')) as open_opportunities,
      (select count(*)::int from opportunities where status = 'implemented') as implemented,
      (select count(*)::int from opportunities where detected and narrative_source = 'ai') as ai_texts,
      (select count(*)::int from opportunities where detected and narrative_source = 'template') as template_texts`;
  return r;
}

/** New businesses and analysis runs per day for the last 14 days (days with nothing are included). */
export async function adminDaily(): Promise<{ day: string; businesses: number; analyses: number }[]> {
  return db()<{ day: string; businesses: number; analyses: number }[]>`
    select to_char(d, 'YYYY-MM-DD') as day,
      (select count(*)::int from organizations o where o.created_at::date = d) as businesses,
      (select count(*)::int from analysis_runs a where a.started_at::date = d) as analyses
    from generate_series(current_date - 13, current_date, interval '1 day') as d order by d`;
}

export interface AdminBusiness {
  id: string;
  name: string;
  industryProfile: string;
  currency: string;
  dataMode: DataMode;
  createdAt: Date;
  ownerEmail: string | null;
  members: number;
  sources: number;
  openOpportunities: number;
  openImpactMonthly: number; // cents, in the business's currency
  lastAnalysisAt: Date | null;
  lastAnalysisStatus: string | null;
}

const like = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;

export async function adminBusinesses(q = ""): Promise<AdminBusiness[]> {
  const sql = db();
  return sql<AdminBusiness[]>`
    select o.id, o.name, o.industry_profile, o.currency, o.data_mode, o.created_at,
      (select u.email from org_members m join users u on u.id = m.user_id where m.org_id = o.id and m.role = 'owner' limit 1) as owner_email,
      (select count(*)::int from org_members m where m.org_id = o.id) as members,
      (select count(*)::int from data_sources s where s.org_id = o.id and s.kind <> 'simulated') as sources,
      (select count(*)::int from opportunities p where p.org_id = o.id and p.data_mode = o.data_mode and p.detected and p.status in ('new', 'accepted')) as open_opportunities,
      (select coalesce(sum(p.impact_monthly), 0)::float8 from opportunities p where p.org_id = o.id and p.data_mode = o.data_mode and p.detected and p.status in ('new', 'accepted')) as open_impact_monthly,
      la.started_at as last_analysis_at, la.status as last_analysis_status
    from organizations o
    left join lateral (select started_at, status from analysis_runs a where a.org_id = o.id order by started_at desc limit 1) la on true
    where ${q ? sql`o.name ilike ${like(q)} or exists (select 1 from org_members m join users u on u.id = m.user_id where m.org_id = o.id and u.email ilike ${like(q)})` : sql`true`}
    order by o.created_at desc limit 200`;
}

export interface AdminUser {
  id: string;
  email: string | null;
  createdAt: Date;
  orgName: string | null;
  role: Role | null;
}

export async function adminUsers(q = ""): Promise<AdminUser[]> {
  const sql = db();
  return sql<AdminUser[]>`
    select u.id, u.email, u.created_at, o.name as org_name, m.role
    from users u left join org_members m on m.user_id = u.id left join organizations o on o.id = m.org_id
    where ${q ? sql`u.email ilike ${like(q)} or o.name ilike ${like(q)}` : sql`true`}
    order by u.created_at desc limit 200`;
}

export interface AdminActivity {
  id: string;
  kind: "analysis" | "import" | "job";
  orgName: string;
  status: "running" | "succeeded" | "failed";
  startedAt: Date;
  seconds: number | null;
  findings: number | null; // analysis that succeeded
  fileName: string | null; // import of a file
  sourceKind: SourceKind | null;
  category: Category | null;
  records: number | null;
  error: string | null;
}

/** The latest analysis runs, imports and nightly jobs across all businesses, newest first. */
export async function adminActivity(onlyFailed = false): Promise<AdminActivity[]> {
  const sql = db();
  return sql<AdminActivity[]>`
    select * from (
      select a.id, 'analysis' as kind, o.name as org_name, a.status, a.started_at,
        extract(epoch from a.finished_at - a.started_at)::float8 as seconds,
        case when a.status = 'succeeded' then a.findings_count end as findings, null as file_name, null as source_kind, null as category, null::int as records, a.error
      from analysis_runs a join organizations o on o.id = a.org_id
      union all
      select r.id, 'import', o.name, r.status, r.started_at,
        extract(epoch from r.finished_at - r.started_at)::float8,
        null, r.file_name, s.kind, s.category, r.records, r.error
      from sync_runs r join organizations o on o.id = r.org_id join data_sources s on s.id = r.source_id
      union all
      select j.id, 'job', o.name, case when j.status in ('succeeded', 'failed') then j.status else 'running' end, coalesce(j.started_at, j.created_at),
        extract(epoch from j.finished_at - j.started_at)::float8,
        null, null, null, null, j.records, j.error
      from jobs j join organizations o on o.id = j.org_id
    ) x
    where ${onlyFailed ? sql`status = 'failed'` : sql`true`}
    order by started_at desc limit 100`;
}

export interface AdminRequest {
  id: string;
  email: string;
  name: string;
  company: string;
  website: string | null;
  phone: string | null;
  locale: string;
  createdAt: Date;
}

/** Early-access requests from the landing page, newest first. */
export async function adminRequests(): Promise<AdminRequest[]> {
  return db()<AdminRequest[]>`select * from access_requests order by created_at desc limit 500`;
}

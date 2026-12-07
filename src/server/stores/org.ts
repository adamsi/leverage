import "server-only";
import type { Category, DataMode } from "@/domain/types";
import { db } from "../db";

export interface Org {
  id: string;
  name: string;
  industryProfile: string;
  currency: string;
  onboardingAnswers: Record<string, unknown>;
  aiEnabled: boolean;
  dataMode: DataMode;
}

/** owner: everything. editor: everything except settings, team and deleting the business. viewer: read only. */
export type Role = "owner" | "editor" | "viewer";
export interface Membership {
  org: Org;
  role: Role;
}

/** For background jobs, where there is no signed-in person: the business the job row belongs to. */
export async function getOrg(orgId: string): Promise<Org | null> {
  const [org] = await db()<Org[]>`select id, name, industry_profile, currency, onboarding_answers, ai_enabled, data_mode from organizations where id = ${orgId}`;
  return org ?? null;
}

export async function getOrgForUser(userId: string): Promise<Membership | null> {
  const [row] = await db()<(Org & { role: Role })[]>`
    select o.id, o.name, o.industry_profile, o.currency, o.onboarding_answers, o.ai_enabled, o.data_mode, m.role
    from organizations o join org_members m on m.org_id = o.id
    where m.user_id = ${userId} order by o.created_at limit 1`;
  if (!row) return null;
  const { role, ...org } = row;
  return { org, role };
}

/** Joins the business that invited this email (the oldest invite), if any. The caller has checked the email is verified. */
export async function joinInvitedOrg(userId: string, email: string): Promise<Membership | null> {
  await db().begin(async (tx) => {
    const [inv] = await tx<{ orgId: string; role: Role }[]>`
      select org_id, role from org_invites where email = ${email.toLowerCase()} order by created_at limit 1 for update`;
    if (!inv) return;
    await tx`insert into org_members (org_id, user_id, role) values (${inv.orgId}, ${userId}, ${inv.role}) on conflict do nothing`;
    await tx`delete from org_invites where org_id = ${inv.orgId} and email = ${email.toLowerCase()}`;
  });
  return getOrgForUser(userId);
}

export interface TeamMember {
  userId: string;
  email: string | null;
  role: Role;
}

export async function listTeam(orgId: string): Promise<{ members: TeamMember[]; invites: { email: string; role: Role }[] }> {
  const sql = db();
  const [members, invites] = await Promise.all([
    sql<TeamMember[]>`select m.user_id, u.email, m.role from org_members m join users u on u.id = m.user_id where m.org_id = ${orgId} order by m.role = 'owner' desc, u.email`,
    sql<{ email: string; role: Role }[]>`select email, role from org_invites where org_id = ${orgId} order by created_at`,
  ]);
  return { members, invites };
}

export async function addInvite(orgId: string, email: string, role: Exclude<Role, "owner">) {
  await db()`insert into org_invites (org_id, email, role) values (${orgId}, ${email.toLowerCase()}, ${role})
    on conflict (org_id, email) do update set role = excluded.role`;
}

export async function removeInvite(orgId: string, email: string) {
  await db()`delete from org_invites where org_id = ${orgId} and email = ${email.toLowerCase()}`;
}

/** Owners cannot be removed, so a business always keeps one. */
export async function removeMember(orgId: string, userId: string) {
  await db()`delete from org_members where org_id = ${orgId} and user_id = ${userId} and role <> 'owner'`;
}

/** Deletes the business and, through the foreign keys, every row that belongs to it. */
export async function deleteOrg(orgId: string) {
  await db()`delete from organizations where id = ${orgId}`;
}

export async function createOrg(
  userId: string,
  input: { name: string; industryProfile: string; currency: string; answers: Record<string, unknown>; dataMode: DataMode },
): Promise<Org> {
  return db().begin(async (tx) => {
    // One org per user: a double submit waits here, then gets the org the first one created.
    await tx`select pg_advisory_xact_lock(hashtext(${userId}))`;
    const [existing] = await tx<Org[]>`
      select o.id, o.name, o.industry_profile, o.currency, o.onboarding_answers, o.ai_enabled, o.data_mode
      from organizations o join org_members m on m.org_id = o.id where m.user_id = ${userId} order by o.created_at limit 1`;
    if (existing) return existing;
    const [org] = await tx<Org[]>`
      insert into organizations (name, industry_profile, currency, onboarding_answers, data_mode)
      values (${input.name}, ${input.industryProfile}, ${input.currency}, ${tx.json(input.answers as never)}, ${input.dataMode})
      returning id, name, industry_profile, currency, onboarding_answers, ai_enabled, data_mode`;
    await tx`insert into org_members (org_id, user_id, role) values (${org.id}, ${userId}, 'owner')`;
    return org;
  });
}

export async function updateOrg(
  orgId: string,
  patch: Partial<Pick<Org, "name" | "industryProfile" | "currency" | "aiEnabled" | "dataMode">> & { domains?: Category[] },
): Promise<void> {
  const sql = db();
  const o = patch;
  await sql`
    update organizations set
      name = coalesce(${o.name ?? null}, name),
      industry_profile = coalesce(${o.industryProfile ?? null}, industry_profile),
      currency = coalesce(${o.currency ?? null}, currency),
      ai_enabled = coalesce(${o.aiEnabled ?? null}, ai_enabled),
      data_mode = coalesce(${o.dataMode ?? null}, data_mode),
      onboarding_answers = onboarding_answers || ${sql.json(o.domains ? { domains: o.domains } : {})}
    where id = ${orgId}`;
}

/** Data arrived for an area the business had left out: add it to its list, so its own data is never hidden. */
export async function addDomain(orgId: string, category: Category) {
  await db()`
    update organizations
    set onboarding_answers = jsonb_set(onboarding_answers, '{domains}', onboarding_answers->'domains' || to_jsonb(${category}::text))
    where id = ${orgId} and jsonb_typeof(onboarding_answers->'domains') = 'array' and not onboarding_answers->'domains' ? ${category}`;
}

const EXPORT_TABLES = ["data_sources", "sync_runs", "sales_facts", "marketing_facts", "inventory_facts", "finance_facts", "analysis_runs", "opportunities", "opportunity_events", "outcomes", "jobs"];

/** Every org-scoped table, for the "download all data" export. */
export async function exportOrgData(orgId: string): Promise<Record<string, unknown[]>> {
  const sql = db();
  const rows = await Promise.all(EXPORT_TABLES.map((t) => sql`select * from ${sql(t)} where org_id = ${orgId}`));
  return Object.fromEntries(EXPORT_TABLES.map((t, i) => [t, rows[i]]));
}

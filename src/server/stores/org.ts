import "server-only";
import type { DataMode } from "@/domain/types";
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

export async function getOrgForUser(userId: string): Promise<Org | null> {
  const [org] = await db()<Org[]>`
    select o.id, o.name, o.industry_profile, o.currency, o.onboarding_answers, o.ai_enabled, o.data_mode
    from organizations o join org_members m on m.org_id = o.id
    where m.user_id = ${userId} order by o.created_at limit 1`;
  return org ?? null;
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
  patch: Partial<Pick<Org, "name" | "industryProfile" | "currency" | "aiEnabled" | "dataMode">>,
): Promise<void> {
  const sql = db();
  const o = patch;
  await sql`
    update organizations set
      name = coalesce(${o.name ?? null}, name),
      industry_profile = coalesce(${o.industryProfile ?? null}, industry_profile),
      currency = coalesce(${o.currency ?? null}, currency),
      ai_enabled = coalesce(${o.aiEnabled ?? null}, ai_enabled),
      data_mode = coalesce(${o.dataMode ?? null}, data_mode)
    where id = ${orgId}`;
}

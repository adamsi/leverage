import { randomUUID } from "node:crypto";
import { afterAll, beforeEach } from "vitest";
import { db } from "@/server/db";
import { createOrg, type Org } from "@/server/stores/org";

const TABLES = [
  "users", "organizations", "org_members", "org_invites", "data_sources", "sync_runs", "priority_connections", "sales_facts", "marketing_facts",
  "inventory_facts", "finance_facts", "analysis_runs", "opportunities", "opportunity_events", "outcomes", "narrations", "jobs", "chat_messages", "access_requests",
];

/** Clean tables before every test and close the shared client after the file. */
export function setupTestDb() {
  beforeEach(async () => {
    await db().unsafe(`truncate ${TABLES.join(", ")} cascade`);
  });
  afterAll(async () => {
    await db().end();
    delete (globalThis as { __sql?: unknown }).__sql;
  });
}

export async function makeOrg(name: string, patch: Partial<Pick<Org, "industryProfile" | "dataMode">> = {}): Promise<{ org: Org; userId: string }> {
  const [user] = await db()<{ id: string }[]>`insert into users (clerk_user_id, email) values (${`user_${randomUUID()}`}, ${`${name}@example.com`}) returning id`;
  const org = await createOrg(user.id, {
    name,
    industryProfile: patch.industryProfile ?? "retail_ecommerce",
    currency: "USD",
    answers: {},
    dataMode: patch.dataMode ?? "simulated",
  });
  return { org, userId: user.id };
}

export async function count(table: string, orgId: string): Promise<number> {
  const [r] = await db()<{ n: number }[]>`select count(*)::int as n from ${db()(table)} where org_id = ${orgId}`;
  return r.n;
}

export const FACT_TABLES = ["sales_facts", "marketing_facts", "inventory_facts", "finance_facts"];

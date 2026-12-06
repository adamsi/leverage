import "server-only";
import { db } from "../db";

/** `secret` is the encrypted password or access token; only services/priority.ts can read it. */
export interface PriorityConnection {
  serviceUrl: string;
  username: string;
  secret: string;
}

export async function getConnection(orgId: string): Promise<PriorityConnection | null> {
  const [row] = await db()<PriorityConnection[]>`select service_url, username, secret from priority_connections where org_id = ${orgId}`;
  return row ?? null;
}

export async function saveConnection(orgId: string, c: PriorityConnection) {
  await db()`
    insert into priority_connections (org_id, service_url, username, secret) values (${orgId}, ${c.serviceUrl}, ${c.username}, ${c.secret})
    on conflict (org_id) do update set service_url = excluded.service_url, username = excluded.username, secret = excluded.secret`;
}

export async function deleteConnection(orgId: string) {
  await db()`delete from priority_connections where org_id = ${orgId}`;
}

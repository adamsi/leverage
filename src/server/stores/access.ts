import "server-only";
import { db } from "../db";

export interface AccessRequest {
  email: string | null;
  phone: string | null;
  locale: string;
}

/** Saves an early-access request. Asking again with the same email updates the phone and keeps the first date. */
export async function saveAccessRequest(r: AccessRequest): Promise<void> {
  await db()`
    insert into access_requests ${db()(r)}
    on conflict (email) do update set phone = excluded.phone, locale = excluded.locale`;
}

/** The form is open to everyone, so it stops taking requests after 20 new ones in a minute. */
export async function accessRequestsOverLimit(): Promise<boolean> {
  const [r] = await db()<{ n: number }[]>`select count(*)::int as n from access_requests where created_at > now() - interval '1 minute'`;
  return r.n >= 20;
}

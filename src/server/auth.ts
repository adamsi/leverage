import "server-only";
import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { db } from "./db";
import { getOrgForUser, joinInvitedOrg, type Membership } from "./stores/org";

export interface UserCtx {
  userId: string; // internal users.id
  clerkUserId: string;
}

/** Clerk proves who you are; our DB owns users and orgs. Creates the internal user once. */
export const requireUser = cache(async (): Promise<UserCtx> => {
  const { userId: clerkUserId } = await auth();
  if (!clerkUserId) redirect("/sign-in");
  const sql = db();
  const [existing] = await sql<{ id: string }[]>`select id from users where clerk_user_id = ${clerkUserId}`;
  if (existing) return { userId: existing.id, clerkUserId };
  const cu = await currentUser();
  const [created] = await sql<{ id: string }[]>`
    insert into users (clerk_user_id, email) values (${clerkUserId}, ${cu?.primaryEmailAddress?.emailAddress ?? null})
    on conflict (clerk_user_id) do update set email = coalesce(users.email, excluded.email)
    returning id`;
  return { userId: created.id, clerkUserId };
});

/** The single entry point for org-scoped pages and actions. The org is never taken from the client.
 * Cached per request, so the layout and the page share one lookup. */
export const requireContext = cache(async (): Promise<UserCtx & Membership> => {
  const user = await requireUser();
  const membership = await findMembership(user.userId);
  if (!membership) redirect("/onboarding");
  return { ...user, ...membership };
});

/** The user's business, or the one they were invited to (joined now, only for a verified email). */
export async function findMembership(userId: string): Promise<Membership | null> {
  const existing = await getOrgForUser(userId);
  if (existing) return existing;
  const email = (await currentUser())?.primaryEmailAddress;
  if (email?.verification?.status !== "verified") return null;
  return joinInvitedOrg(userId, email.emailAddress);
}

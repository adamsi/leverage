import "server-only";
import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { notFound, redirect } from "next/navigation";
import { isAdminEmail } from "./admins";
import { db } from "./db";
import { getOrgForUser, joinInvitedOrg, type Membership } from "./stores/org";

export interface UserCtx {
  userId: string; // internal users.id
  clerkUserId: string;
  /** The email stored when the user was created. Used to show the admin link; the admin pages check the live, verified email. */
  isAdmin: boolean;
}

/** Clerk proves who you are; our DB owns users and orgs. Creates the internal user once. */
export const requireUser = cache(async (): Promise<UserCtx> => {
  const { userId: clerkUserId } = await auth();
  if (!clerkUserId) redirect("/sign-in");
  const sql = db();
  const [existing] = await sql<{ id: string; email: string | null }[]>`select id, email from users where clerk_user_id = ${clerkUserId}`;
  if (existing) return { userId: existing.id, clerkUserId, isAdmin: isAdminEmail(existing.email) };
  const cu = await currentUser();
  const [created] = await sql<{ id: string; email: string | null }[]>`
    insert into users (clerk_user_id, email) values (${clerkUserId}, ${cu?.primaryEmailAddress?.emailAddress ?? null})
    on conflict (clerk_user_id) do update set email = coalesce(users.email, excluded.email)
    returning id, email`;
  return { userId: created.id, clerkUserId, isAdmin: isAdminEmail(created.email) };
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

/** Admin pages and downloads: only a signed-in person whose verified email is on the admin list. Everyone else gets "not found". */
export const requireAdmin = cache(async (): Promise<{ email: string }> => {
  await requireUser();
  const email = (await currentUser())?.primaryEmailAddress;
  if (email?.verification?.status !== "verified" || !isAdminEmail(email.emailAddress)) {
    console.warn(JSON.stringify({ event: "admin_denied" }));
    notFound();
  }
  return { email: email.emailAddress };
});

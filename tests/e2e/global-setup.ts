import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clerkSetup } from "@clerk/testing/playwright";
import { createClerkClient } from "@clerk/backend";

export const USER_FILE = join(tmpdir(), "leverage-e2e-user.json");
export const ADMIN_EMAIL = "e2e-admin+clerk_test@example.com";

/** Gets a Clerk testing token and creates a fresh test user (deleted in teardown). */
export default async function globalSetup() {
  await clerkSetup();
  const clerk = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY! });
  // A fixed address, so the server (already running) can list it in ADMIN_EMAILS; a leftover from a broken run is removed first.
  const email = ADMIN_EMAIL;
  for (const old of (await clerk.users.getUserList({ emailAddress: [email] })).data) await clerk.users.deleteUser(old.id);
  const user = await clerk.users.createUser({ emailAddress: [email], password: `Lv-${Date.now()}-e2e!x`, skipPasswordChecks: true });
  writeFileSync(USER_FILE, JSON.stringify({ id: user.id, email }));
}

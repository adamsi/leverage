import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clerkSetup } from "@clerk/testing/playwright";
import { createClerkClient } from "@clerk/backend";

export const USER_FILE = join(tmpdir(), "leverage-e2e-user.json");

/** Gets a Clerk testing token and creates a fresh test user (deleted in teardown). */
export default async function globalSetup() {
  await clerkSetup();
  const clerk = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY! });
  const email = `e2e-${Date.now()}+clerk_test@example.com`;
  const user = await clerk.users.createUser({ emailAddress: [email], password: `Lv-${Date.now()}-e2e!x`, skipPasswordChecks: true });
  writeFileSync(USER_FILE, JSON.stringify({ id: user.id, email }));
}

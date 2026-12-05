import { readFileSync } from "node:fs";
import { createClerkClient } from "@clerk/backend";
import { USER_FILE } from "./global-setup";

export default async function globalTeardown() {
  const { id } = JSON.parse(readFileSync(USER_FILE, "utf8"));
  await createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY! }).users.deleteUser(id);
}

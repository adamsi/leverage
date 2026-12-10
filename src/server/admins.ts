import { createHash } from "node:crypto";

/**
 * Who may open the admin panel: the people who are members of the GitHub project.
 * The repository is public, so the list holds the SHA-256 of each lower-cased email, not the email.
 * To add someone: printf '%s' 'name@example.com' | sha256sum
 * or, without a code change, list plain emails (comma-separated) in the ADMIN_EMAILS setting.
 */
const ADMIN_EMAIL_HASHES = new Set([
  "d96af79a50e751b2c7ee9063ab296de3c96109e62b237054c3dc572a1309b12a",
  "c1083917d2de77325e4ddf22bc9459f1b689a0eedff5afc5c80a4e1bce170d8d",
]);

export function isAdminEmail(email: string | null | undefined): boolean {
  const e = email?.trim().toLowerCase();
  if (!e) return false;
  const extra = (process.env.ADMIN_EMAILS ?? "").toLowerCase().split(",").map((x) => x.trim());
  return extra.includes(e) || ADMIN_EMAIL_HASHES.has(createHash("sha256").update(e).digest("hex"));
}

import { afterEach, describe, expect, it, vi } from "vitest";
import { isAdminEmail } from "@/server/admins";

describe("admin list", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("unknown, empty and missing emails are not admins", () => {
    expect(isAdminEmail("someone@example.com")).toBe(false);
    expect(isAdminEmail("")).toBe(false);
    expect(isAdminEmail(null)).toBe(false);
  });

  it("ADMIN_EMAILS adds admins, ignoring case and spaces", () => {
    vi.stubEnv("ADMIN_EMAILS", "First@Example.com, second@example.com");
    expect(isAdminEmail("first@example.com")).toBe(true);
    expect(isAdminEmail(" SECOND@example.com ")).toBe(true);
    expect(isAdminEmail("third@example.com")).toBe(false);
  });

  it("an empty ADMIN_EMAILS does not make a blank email an admin", () => {
    vi.stubEnv("ADMIN_EMAILS", "");
    expect(isAdminEmail(" ")).toBe(false);
  });
});

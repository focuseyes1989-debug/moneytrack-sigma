import { afterEach, describe, expect, it, vi } from "vitest";
import { isAllowedEmail, isAllowedGoogle, isAllowedSession } from "@/lib/auth/personal-access";

afterEach(() => vi.unstubAllEnvs());
describe("personal deployment access", () => {
  it("permits verified public Google users without opening password or mail access", () => {
    vi.stubEnv("PERSONAL_EMAIL", "owner@example.com");
    vi.stubEnv("PUBLIC_GOOGLE_SIGNUP", "true");
    vi.stubEnv("AUTH_GOOGLE_ID", "test-client");
    vi.stubEnv("AUTH_GOOGLE_SECRET", "test-secret");
    expect(isAllowedGoogle("aprilpoelayphyu@gmail.com", true)).toBe(true);
    expect(isAllowedGoogle("aprilpoelayphyu@gmail.com", false)).toBe(false);
    expect(isAllowedGoogle(null, true)).toBe(false);
    expect(isAllowedEmail("aprilpoelayphyu@gmail.com")).toBe(false);
    expect(isAllowedSession("aprilpoelayphyu@gmail.com", true)).toBe(true);
    expect(isAllowedSession("aprilpoelayphyu@gmail.com", false)).toBe(false);
    vi.stubEnv("AUTH_GOOGLE_SECRET", "");
    expect(isAllowedGoogle("aprilpoelayphyu@gmail.com", true)).toBe(false);
    expect(isAllowedSession("aprilpoelayphyu@gmail.com", true)).toBe(false);
  });
  it("allows only the configured owner, regardless of email casing", () => {
    vi.stubEnv("PERSONAL_EMAIL", " Owner@example.com ");
    expect(isAllowedEmail("owner@EXAMPLE.com")).toBe(true);
    expect(isAllowedEmail("other@example.com")).toBe(false);
    expect(isAllowedEmail(null)).toBe(false);
    expect(isAllowedEmail(undefined)).toBe(false);
  });
  it("preserves public signup when the optional restriction is unset", () => {
    vi.stubEnv("PERSONAL_EMAIL", "");
    expect(isAllowedEmail("other@example.com")).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { canonicalOrigin, canonicalRedirect } from "../../lib/auth/origin";

const env = {
  APP_URL: "http://127.0.0.1:3100",
  AUTH_URL: "http://127.0.0.1:3100",
  NODE_ENV: "test" as const,
};
describe("canonical authentication redirects", () => {
  it("uses APP_URL for relative redirects instead of the internal localhost origin", () => {
    expect(canonicalOrigin(env)).toBe("http://127.0.0.1:3100");
    expect(canonicalRedirect("/login", env)).toBe("http://127.0.0.1:3100/login");
    expect(canonicalRedirect("/transactions?type=INCOME#recent", env)).toBe(
      "http://127.0.0.1:3100/transactions?type=INCOME#recent",
    );
  });
  it.each([
    "https://evil.example/",
    "//evil.example/path",
    "javascript:alert(1)",
    "http://localhost:3100/login",
    "http://evil@127.0.0.1:3100/login",
  ])("rejects unsafe or noncanonical callback %s", (url) => {
    expect(canonicalRedirect(url, env)).toBe("http://127.0.0.1:3100/dashboard");
  });
  it("fails closed for missing, mismatched or non-HTTPS production origins", () => {
    expect(() => canonicalOrigin({})).toThrow();
    expect(() => canonicalOrigin({ ...env, AUTH_URL: "http://localhost:3100" })).toThrow();
    expect(() => canonicalOrigin({ ...env, NODE_ENV: "production" })).toThrow();
    expect(() => canonicalOrigin({ APP_URL: "https://example.test/money" })).toThrow();
    expect(
      canonicalOrigin({
        APP_URL: "https://money.example.test",
        AUTH_URL: "https://money.example.test",
        NODE_ENV: "production",
      }),
    ).toBe("https://money.example.test");
  });
});

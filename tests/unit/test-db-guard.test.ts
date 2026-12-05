import { describe, it, expect } from "vitest";
import { assertTestDatabaseUrl } from "../../scripts/test-env";
describe("test database safety guard", () => {
  it.each([
    undefined,
    "not-a-url",
    "https://localhost/moneytrack_test",
    "postgresql://u:p@db.example.com/moneytrack_test",
    "postgresql://u:p@localhost/moneytrack",
    "postgresql://u:p@localhost/moneytrack_test?schema=private",
  ])("rejects unsafe target %s", (url) => {
    expect(() => assertTestDatabaseUrl(url)).toThrow();
  });
  it("accepts a dedicated loopback database and refuses the configured app database", () => {
    const url = "postgresql://u:p@127.0.0.1:55432/moneytrack_test_ci";
    expect(assertTestDatabaseUrl(url)).toContain("moneytrack_test_ci");
    expect(() => assertTestDatabaseUrl(url, url)).toThrow(/must differ/);
    expect(() => assertTestDatabaseUrl(url, url.replace("127.0.0.1", "localhost"))).toThrow(
      /must differ/,
    );
  });
});

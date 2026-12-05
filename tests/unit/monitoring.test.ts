import { describe, expect, it } from "vitest";
import { scrubError, privateDataCollection } from "../../lib/monitoring";

describe("monitoring privacy", () => {
  it("removes identity, financial payloads and bearer tokens while keeping stack locations", () => {
    const event = scrubError({
      type: undefined,
      event_id: "event123",
      level: "error",
      message: "private salary 1000",
      request: {
        url: "https://example.test/reset-password?token=secret",
        headers: { cookie: "session=secret" },
        data: "password=secret",
      },
      user: { email: "person@example.test" },
      extra: { note: "private" },
      contexts: { financial: { balance: "1000" } },
      tags: { email: "person@example.test" },
      breadcrumbs: [{ message: "private" }],
      transaction: "/transactions/private-id",
      exception: {
        values: [
          {
            type: "Error",
            value: "SQL with private note",
            stacktrace: {
              frames: [
                {
                  filename: "https://example.test/app.js?token=secret",
                  lineno: 42,
                  vars: { password: "secret" },
                },
              ],
            },
          },
        ],
      },
    });
    const serialized = JSON.stringify(event);
    for (const sensitive of ["secret", "salary", "1000", "person@", "private"])
      expect(serialized).not.toContain(sensitive);
    expect(event.exception?.values?.[0].stacktrace?.frames?.[0]).toEqual({
      filename: "https://example.test/app.js",
      lineno: 42,
    });
    expect(event.event_id).toBe("event123");
  });
  it("disables collection of HTTP bodies, cookies, query values, DB data and stack variables", () => {
    expect(privateDataCollection.httpBodies).toEqual([]);
    for (const key of [
      "userInfo",
      "cookies",
      "httpHeaders",
      "urlQueryParams",
      "databaseQueryData",
      "stackFrameVariables",
    ] as const)
      expect(privateDataCollection[key]).toBe(false);
  });
});

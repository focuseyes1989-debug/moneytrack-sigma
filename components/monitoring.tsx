"use client";
import { Analytics } from "@vercel/analytics/react";

export function Monitoring() {
  if (process.env.NEXT_PUBLIC_VERCEL_ANALYTICS !== "true") return null;
  return (
    <Analytics
      beforeSend={(event) => {
        const url = new URL(event.url);
        const safe = [
          "/login",
          "/register",
          "/dashboard",
          "/transactions",
          "/budgets",
          "/reports",
          "/settings",
        ];
        if (!safe.includes(url.pathname)) return null;
        // No search terms, date ranges, tokens, record IDs, or custom event payloads.
        return { ...event, url: `${url.origin}${url.pathname}` };
      }}
    />
  );
}

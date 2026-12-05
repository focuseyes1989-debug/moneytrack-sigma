"use client";
import { captureException } from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    captureException(error);
  }, [error]);
  return (
    <html lang="my">
      <body>
        <h1>တစ်ခုခု မှားယွင်းသွားပါသည် / Something went wrong</h1>
        <button onClick={reset}>ပြန်စမ်းရန် / Try again</button>
      </body>
    </html>
  );
}

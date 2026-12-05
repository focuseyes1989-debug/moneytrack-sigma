"use client";
import Link from "next/link";
import { useReportLanguage } from "./language";
export function ReportErrorMessage({
  code,
  reset,
}: {
  code: "invalidRange" | "serverError";
  reset?: () => void;
}) {
  const { t } = useReportLanguage();
  return (
    <section
      role="alert"
      className="rounded-2xl border bg-white p-8 dark:border-slate-800 dark:bg-slate-900"
    >
      <p className="text-sm leading-loose">{t[code]}</p>
      {reset ? (
        <button
          onClick={reset}
          className="mt-5 rounded-xl bg-emerald-800 px-4 py-3 text-sm text-white"
        >
          {t.refresh}
        </button>
      ) : (
        <Link
          href="/reports"
          className="mt-5 inline-block text-sm text-emerald-700 underline dark:text-emerald-400"
        >
          {t["this-month"]}
        </Link>
      )}
    </section>
  );
}

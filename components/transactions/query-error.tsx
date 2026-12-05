"use client";
import Link from "next/link";
import { useTransactionLanguage } from "./messages";
export function QueryError({ code }: { code: string }) {
  const { t } = useTransactionLanguage();
  return (
    <section
      role="alert"
      className="rounded-2xl border bg-white p-8 dark:border-slate-800 dark:bg-slate-900"
    >
      <p className="leading-loose">{t(code)}</p>
      <Link
        href="/transactions"
        className="mt-5 inline-block text-sm text-emerald-700 underline dark:text-emerald-400"
      >
        {t("clear")}
      </Link>
    </section>
  );
}

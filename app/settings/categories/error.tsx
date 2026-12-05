"use client";
import { useCategoryLanguage } from "@/components/categories/messages";
export default function CategoryError({ reset }: { reset: () => void }) {
  const { t } = useCategoryLanguage();
  return (
    <section
      role="alert"
      className="rounded-2xl border bg-white p-8 dark:border-slate-800 dark:bg-slate-900"
    >
      <p className="leading-loose">{t("serverError")}</p>
      <button
        type="button"
        onClick={reset}
        className="mt-5 rounded-xl bg-emerald-800 px-4 py-3 text-sm text-white"
      >
        {t("reload")}
      </button>
    </section>
  );
}

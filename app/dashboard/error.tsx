"use client";
import { useDashboardLanguage } from "@/components/dashboard/messages";
export default function DashboardError({ reset }: { reset: () => void }) {
  const { d } = useDashboardLanguage();
  return (
    <section
      role="alert"
      className="rounded-2xl border border-red-200 bg-white p-8 dark:border-red-900 dark:bg-slate-900"
    >
      <h1 className="text-xl font-semibold leading-loose">{d("errorTitle")}</h1>
      <p className="mt-3 text-sm leading-loose text-slate-500">{d("errorHint")}</p>
      <button
        onClick={reset}
        className="mt-5 rounded-xl bg-emerald-800 px-5 py-3 text-sm text-white"
      >
        {d("retry")}
      </button>
    </section>
  );
}

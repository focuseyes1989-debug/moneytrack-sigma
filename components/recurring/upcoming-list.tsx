"use client";
import { formatCurrencyMoney as formatMoney } from "@/lib/currency-display";
import Link from "next/link";
import { formatInTimeZone } from "date-fns-tz";
import { useLanguage } from "@/components/auth/language";

export function UpcomingList({
  items,
}: {
  items: {
    id: string;
    name: string;
    amount: string;
    currency: "MMK" | "USD" | "THB";
    date: string;
    timeZone: string;
  }[];
}) {
  const { language } = useLanguage();
  const my = language === "my";
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">
          {my ? "နောက်ရက် ၃၀ အတွက် ငွေစာရင်းအစီအစဉ်" : "Scheduled in the next 30 days"}
        </h2>
        <Link href="/settings/recurring" className="text-sm text-emerald-700 dark:text-emerald-400">
          {my ? "စီမံရန်" : "Manage rules"}
        </Link>
      </div>
      <p className="mt-2 text-sm text-slate-500">
        {my
          ? "ပထမဆုံး ၅၀ ခုကို ပြထားသည်။ လက်ကျန်ငွေထဲ မပါဝင်သေးပါ။"
          : "First 50 upcoming occurrences. These are not yet included in balances."}
      </p>
      {!items.length ? (
        <p className="py-6 text-slate-500">
          {my
            ? "ပုံမှန်ငွေစာရင်း ထည့်ပြီး အစီအစဉ်ချနိုင်ပါသည်။"
            : "Add a recurring rule to plan your salary, bills or subscriptions."}
        </p>
      ) : (
        <ul className="mt-4 max-h-96 divide-y divide-slate-100 overflow-auto dark:divide-slate-800">
          {items.map((item) => (
            <li key={item.id} className="flex justify-between gap-4 py-3">
              <div>
                <p>{item.name}</p>
                <p className="text-xs text-slate-500">
                  {formatInTimeZone(item.date, item.timeZone, "yyyy-MM-dd HH:mm")} · {item.timeZone}
                </p>
              </div>
              <span className="shrink-0 font-medium">
                {formatMoney(item.amount, item.currency, language)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

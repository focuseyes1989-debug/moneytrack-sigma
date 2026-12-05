"use client";
import { useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/components/auth/language";
import { preferencesSchema } from "@/lib/recurring/validation";
import { useToast } from "@/components/settings/ui";
type Preferences = {
  emailNotifications: boolean;
  recurringEmails: boolean;
  summaryEmails: boolean;
  budgetEmails: boolean;
  budgetInApp: boolean;
  recurringInApp: boolean;
  summaryInApp: boolean;
};
export function NotificationPreferences({ initial }: { initial: Preferences }) {
  const { language } = useLanguage(),
    my = language === "my";
  const toast = useToast();
  const [value, setValue] = useState(initial),
    [busy, setBusy] = useState(false),
    [status, setStatus] = useState("");
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus("");
    try {
      const payload = preferencesSchema.parse(value);
      const r = await fetch("/api/notifications/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!r.ok) throw new Error();
      const message = my ? "သိမ်းပြီးပါပြီ။" : "Settings saved.";
      setStatus(message);
      toast(message);
    } catch {
      const message = my
        ? "သိမ်း၍မရပါ။ ပြန်ကြိုးစားပါ။"
        : "Could not save settings. Please try again.";
      setStatus(message);
      toast(message, true);
    } finally {
      setBusy(false);
    }
  }
  const labels: [keyof Preferences, string, string][] = [
    ["emailNotifications", "Enable email notifications", "အီးမေးလ် အသိပေးချက် ဖွင့်ရန်"],
    [
      "recurringEmails",
      "Email: recurring transactions created",
      "အီးမေးလ်: ပုံမှန်ငွေစာရင်း ထည့်ပြီး အသိပေးရန်",
    ],
    ["budgetEmails", "Email: budget over 90%", "အီးမေးလ်: ဘတ်ဂျက် ၉၀% ကျော်လျှင် အသိပေးရန်"],
    [
      "summaryEmails",
      "Email: weekly and monthly summaries",
      "အီးမေးလ်: အပတ်စဉ်နှင့် လစဉ် အနှစ်ချုပ်",
    ],
    ["budgetInApp", "In-app: budget warnings", "အက်ပ်ထဲတွင်: ဘတ်ဂျက် သတိပေးချက်"],
    ["recurringInApp", "In-app: recurring transactions", "အက်ပ်ထဲတွင်: ပုံမှန်ငွေစာရင်းများ"],
    [
      "summaryInApp",
      "In-app: weekly and monthly summaries",
      "အက်ပ်ထဲတွင်: အပတ်စဉ်နှင့် လစဉ် အနှစ်ချုပ်",
    ],
  ];
  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold">
        {my ? "အသိပေးချက် ဆက်တင်များ" : "Notification settings"}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-500">
        {my
          ? "အီးမေးလ်ကို မူလအတိုင်း ပိတ်ထားပါသည်။ အီးမေးလ်နှင့် အက်ပ်ထဲ အသိပေးချက်များကို သီးခြားရွေးနိုင်ပါသည်။"
          : "Email is off by default. Choose email and in-app notifications separately."}
      </p>
      <form
        onSubmit={save}
        className="mt-6 space-y-5 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        {labels.map(([key, en, mm]) => (
          <label key={key} className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={value[key]}
              disabled={
                busy ||
                (["recurringEmails", "budgetEmails", "summaryEmails"].includes(key) &&
                  !value.emailNotifications)
              }
              onChange={(e) => setValue((v) => ({ ...v, [key]: e.target.checked }))}
              className="h-5 w-5 accent-emerald-700"
            />
            <span>{my ? mm : en}</span>
          </label>
        ))}
        <p role="status" className="text-sm">
          {status}
        </p>
        <button
          disabled={busy}
          className="rounded-xl bg-emerald-800 px-5 py-2.5 text-white disabled:opacity-50"
        >
          {my ? "သိမ်းရန်" : "Save settings"}
        </button>
      </form>
      <Link
        href="/settings/recurring"
        className="mt-5 inline-block text-emerald-700 dark:text-emerald-400"
      >
        {my ? "ပုံမှန်ငွေစာရင်း စီမံရန်" : "Manage recurring transactions"}
      </Link>
    </div>
  );
}

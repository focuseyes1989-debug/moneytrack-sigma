"use client";
import { ComboBox } from "@/components/ui/combo-box";
import { formatCurrencyMoney as formatMoney, currencyOptionLabel } from "@/lib/currency-display";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { formatInTimeZone } from "date-fns-tz";
import Link from "next/link";
import { useLanguage } from "@/components/auth/language";
import { recurringSchema } from "@/lib/recurring/validation";
import type { RuleRow } from "@/lib/queries/recurring";
import type { TransactionOptions } from "@/lib/queries/transactions";

const control =
  "mt-1 w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2.5 dark:border-slate-700";
const button =
  "rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:opacity-50 dark:border-slate-700";
export function RecurringManager({
  rules,
  options,
  today,
  timeZone,
  currency,
}: {
  rules: RuleRow[];
  options: TransactionOptions;
  today: string;
  timeZone: string;
  currency: "MMK" | "USD" | "THB";
}) {
  const { language } = useLanguage(),
    my = language === "my";
  const router = useRouter();
  const [editing, setEditing] = useState<RuleRow | null | undefined>(undefined),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function action(rule: RuleRow, action: string) {
    if (
      action === "delete" &&
      !window.confirm(
        my
          ? "ဤအစီအစဉ်ကို ဖျက်မည်လား? ထည့်ပြီးငွေစာရင်းများ ဆက်ရှိပါမည်။"
          : "Delete this rule? Generated transactions will remain.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/recurring/${rule.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, version: rule.version }),
      });
      if (!response.ok) throw new Error((await response.json()).code);
      router.refresh();
    } catch (e) {
      setError(message(e instanceof Error ? e.message : "", my));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            {my ? "ပုံမှန်ငွေစာရင်းများ" : "Recurring transactions"}
          </h1>
          <Link
            href="/settings/notifications"
            className="text-sm text-emerald-700 dark:text-emerald-400"
          >
            {my ? "အသိပေးချက် ဆက်တင်များ" : "Notification settings"}
          </Link>
        </div>
        <button
          className="rounded-xl bg-emerald-800 px-4 py-3 text-white"
          onClick={() => setEditing(null)}
        >
          {my ? "အစီအစဉ်အသစ်" : "New rule"}
        </button>
      </div>
      <p className="text-sm text-slate-500">
        {my
          ? "Job အလုပ်လုပ်ချိန်တွင် ငွေစာရင်း အလိုအလျောက်ထည့်ပါမည်။ ရပ်ထားပြီး ပြန်ဖွင့်လျှင် နောက်လာမည့်ရက်က စပါမည်။"
          : "Transactions are posted when the scheduled job runs. Resume starts at the next future occurrence; paused dates are not charged."}
      </p>
      {error && (
        <p role="alert" className="text-red-600">
          {error}
        </p>
      )}
      {editing !== undefined && (
        <RuleForm
          key={editing?.id ?? "new"}
          rule={editing}
          options={options}
          today={today}
          timeZone={timeZone}
          currency={currency}
          onClose={() => setEditing(undefined)}
        />
      )}
      {!rules.length && (
        <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          {my
            ? "လစာ၊ အိမ်ငှားခနှင့် subscription များကို အစီအစဉ်ချပါ။"
            : "Plan your salary, rent and subscriptions with your first rule."}
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {rules.map((rule) => (
          <article
            key={rule.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex justify-between gap-3">
              <h2 className="font-semibold">{rule.name}</h2>
              <span
                className={
                  rule.type === "INCOME"
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-rose-600"
                }
              >
                {rule.type === "INCOME" ? "+" : "−"}
                {formatMoney(rule.amount, rule.currency, language)}
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-500">
              {rule.accountName} · {my ? rule.categoryNameMy : rule.categoryName} ·{" "}
              {frequencyLabel(rule.frequency, my)} × {rule.interval}
            </p>
            <p className="mt-2 text-sm">
              {my ? "နောက်တစ်ကြိမ်" : "Next run"}:{" "}
              {formatInTimeZone(rule.nextRunAt, rule.timeZone, "yyyy-MM-dd HH:mm")} ({rule.timeZone}
              )
            </p>
            <p className="mt-2 text-sm">
              {rule.isActive
                ? my
                  ? "ဖွင့်ထားသည်"
                  : "Active"
                : my
                  ? "ရပ်ထားသည်"
                  : "Paused / ended"}
              {rule.failureCode &&
                ` · ${my ? "ငွေစာရင်း/အမျိုးအစားကို စစ်ပြီး ပြင်ဆင်ပါ။" : "Check the account, category and template before resuming."}`}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                disabled={busy}
                onClick={() => action(rule, rule.isActive ? "pause" : "resume")}
                className={button}
              >
                {rule.isActive ? (my ? "ရပ်ရန်" : "Pause") : my ? "ပြန်ဖွင့်ရန်" : "Resume"}
              </button>
              <button disabled={busy} onClick={() => action(rule, "skip")} className={button}>
                {my ? "နောက်တစ်ကြိမ် ကျော်ရန်" : "Skip next"}
              </button>
              <button
                disabled={busy || rule.isTransfer}
                onClick={() => setEditing(rule)}
                className={button}
              >
                {my ? "ပြင်ရန်" : "Edit"}
              </button>
              <button
                disabled={busy}
                onClick={() => action(rule, "delete")}
                className={`${button} text-red-600`}
              >
                {my ? "ဖျက်ရန်" : "Delete"}
              </button>
            </div>
            {rule.isTransfer && (
              <p className="mt-2 text-xs text-slate-500">
                {my
                  ? "Transfer template ကို မူလငွေစာရင်းမှ ပြင်ပါ။"
                  : "Edit transfer templates from their original transaction."}
              </p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
function frequencyLabel(value: string, my: boolean) {
  return (
    {
      DAILY: my ? "နေ့စဉ်" : "Daily",
      WEEKLY: my ? "အပတ်စဉ်" : "Weekly",
      MONTHLY: my ? "လစဉ်" : "Monthly",
      YEARLY: my ? "နှစ်စဉ်" : "Yearly",
    } as Record<string, string>
  )[value];
}
function message(code: string, my: boolean) {
  if (code === "conflict")
    return my
      ? "အချက်အလက် ပြောင်းထားပါသည်။ စာမျက်နှာကို ပြန်ဖွင့်ပါ။"
      : "This rule changed. Refresh and try again.";
  if (code === "ruleEnded")
    return my
      ? "ဤအစီအစဉ်၏ နောက်ဆုံးရက် ကျော်နေပါပြီ။ ပြင်ဆင်ပါ။"
      : "This rule has ended. Edit its end date first.";
  if (code === "startTooOld")
    return my
      ? "စတင်ရက်သည် လွန်ခဲ့သော တစ်နှစ်အတွင်း ဖြစ်ရပါမည်။"
      : "Start within the last year or in the future.";
  if (code === "ruleLimit")
    return my ? "အစီအစဉ် ၁၀၀ အထိသာ ထည့်နိုင်ပါသည်။" : "You can keep up to 100 rules.";
  return my
    ? "သိမ်း၍မရပါ။ အချက်အလက်နှင့် အင်တာနက်ကို စစ်ပြီး ပြန်ကြိုးစားပါ။"
    : "Could not save. Check the form and connection, then try again.";
}
function RuleForm({
  rule,
  options,
  today,
  timeZone,
  currency,
  onClose,
}: {
  rule: RuleRow | null;
  options: TransactionOptions;
  today: string;
  timeZone: string;
  currency: "MMK" | "USD" | "THB";
  onClose: () => void;
}) {
  const { language } = useLanguage(),
    my = language === "my";
  const router = useRouter();
  const [error, setError] = useState("");
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof recurringSchema>, unknown, z.output<typeof recurringSchema>>({
    resolver: zodResolver(recurringSchema),
    defaultValues: rule ?? {
      name: "",
      type: "EXPENSE",
      amount: "",
      currency,
      accountId: "",
      categoryId: "",
      note: "",
      frequency: "MONTHLY",
      interval: 1,
      startDate: today,
      endDate: "",
      scheduleTime: "12:00",
      timeZone,
    },
  });
  const type = watch("type"),
    selectedCurrency = watch("currency");
  const field = (
    name: keyof z.input<typeof recurringSchema>,
    en: string,
    mm: string,
    input: React.ReactNode,
  ) => (
    <label className="block text-sm">
      {my ? mm : en}
      {input}
      {errors[name] && (
        <span className="mt-1 block text-xs text-red-600">
          {my ? "မှန်ကန်သောအချက်အလက် ဖြည့်ပါ။" : "Enter a valid value."}
        </span>
      )}
    </label>
  );
  async function submit(value: z.output<typeof recurringSchema>) {
    setError("");
    try {
      const response = await fetch(rule ? `/api/recurring/${rule.id}` : "/api/recurring", {
        method: rule ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value),
      });
      if (!response.ok) throw new Error((await response.json()).code);
      router.refresh();
      onClose();
    } catch (e) {
      setError(message(e instanceof Error ? e.message : "", my));
    }
  }
  return (
    <form
      onSubmit={handleSubmit(submit)}
      className="rounded-2xl border border-emerald-300 bg-white p-5 dark:border-emerald-900 dark:bg-slate-900"
    >
      <h2 className="mb-4 text-lg font-semibold">
        {rule ? (my ? "အစီအစဉ် ပြင်ရန်" : "Edit rule") : my ? "အစီအစဉ်အသစ်" : "New rule"}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {field(
          "name",
          "Name",
          "အမည်",
          <input {...register("name")} className={control} maxLength={100} />,
        )}
        {field(
          "type",
          "Type",
          "အမျိုးအစား",
          <ComboBox {...register("type")} className={control}>
            <option value="EXPENSE">{my ? "အသုံးစရိတ်" : "Expense"}</option>
            <option value="INCOME">{my ? "ဝင်ငွေ" : "Income"}</option>
          </ComboBox>,
        )}
        {field(
          "amount",
          "Amount",
          "ပမာဏ",
          <input {...register("amount")} inputMode="decimal" className={control} />,
        )}
        {field(
          "currency",
          "Currency",
          "ငွေကြေး",
          <ComboBox {...register("currency")} className={control}>
            {["MMK", "USD", "THB"].map((c) => (
              <option key={c} value={c} aria-label={c}>
                {currencyOptionLabel(c)}
              </option>
            ))}
          </ComboBox>,
        )}
        {field(
          "accountId",
          "Account",
          "ငွေစာရင်း",
          <ComboBox {...register("accountId")} className={control}>
            <option value="">{my ? "ရွေးပါ" : "Choose"}</option>
            {options.accounts
              .filter((a) => a.currency === selectedCurrency)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
          </ComboBox>,
        )}
        {field(
          "categoryId",
          "Category",
          "အမျိုးအစား",
          <ComboBox {...register("categoryId")} className={control}>
            <option value="">{my ? "ရွေးပါ" : "Choose"}</option>
            {options.categories
              .filter((c) => c.type === type)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {my ? c.nameMy : c.name}
                </option>
              ))}
          </ComboBox>,
        )}
        {field(
          "frequency",
          "Frequency",
          "အကြိမ်နှုန်း",
          <ComboBox {...register("frequency")} className={control}>
            {["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].map((f) => (
              <option key={f} value={f}>
                {frequencyLabel(f, my)}
              </option>
            ))}
          </ComboBox>,
        )}
        {field(
          "interval",
          "Every (interval)",
          "ခြားနားကာလ",
          <input
            type="number"
            min={1}
            max={365}
            {...register("interval", { valueAsNumber: true })}
            className={control}
          />,
        )}
        {field(
          "startDate",
          "Start date",
          "စတင်ရက်",
          <input type="date" {...register("startDate")} className={control} />,
        )}
        {field(
          "endDate",
          "End date (optional, inclusive)",
          "နောက်ဆုံးရက် (မဖြည့်လည်းရ)",
          <input type="date" {...register("endDate")} className={control} />,
        )}
        {field(
          "scheduleTime",
          "Local time",
          "ဒေသစံတော်ချိန်",
          <input type="time" {...register("scheduleTime")} className={control} />,
        )}
        {field(
          "timeZone",
          "IANA timezone",
          "Timezone",
          <input {...register("timeZone")} className={control} placeholder="Asia/Yangon" />,
        )}
        {field(
          "note",
          "Note",
          "မှတ်ချက်",
          <textarea {...register("note")} maxLength={500} className={control} />,
        )}
      </div>
      <p className="mt-4 text-sm text-slate-500">
        {my
          ? "ရက်ဟောင်းဖြင့် အသစ်ဖန်တီးပါက မပြီးသေးသောရက်များအတွက် ငွေစာရင်းထည့်ပါမည်။ ပြင်ဆင်မှုက နောက်လာမည့်ရက်များအတွက်သာ ဖြစ်သည်။ လကုန်ရက်များကို အနီးဆုံးရက်ဖြင့် တွက်ပါမည်။"
          : "A new rule with a past start catches up missed dates. Edits affect future occurrences only. Month-end dates clamp to the last day; later months retain the original day."}
      </p>
      {error && (
        <p role="alert" className="mt-3 text-red-600">
          {error}
        </p>
      )}
      <div className="mt-5 flex gap-3">
        <button
          disabled={isSubmitting}
          className="rounded-xl bg-emerald-800 px-5 py-2.5 text-white disabled:opacity-50"
        >
          {my ? "သိမ်းရန်" : "Save"}
        </button>
        <button type="button" onClick={onClose} className={button}>
          {my ? "ပိတ်ရန်" : "Cancel"}
        </button>
      </div>
    </form>
  );
}

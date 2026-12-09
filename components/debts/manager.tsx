"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Pencil, CheckCircle2, HandCoins } from "lucide-react";
import { useLanguage } from "@/components/auth/language";
import { ComboBox } from "@/components/ui/combo-box";
import { DebtDialog } from "./debt-dialog";
import { DebtForm } from "./debt-form";
import { currencyOptionLabel, formatCurrencyMoney } from "@/lib/currency-display";
import { Money } from "@/lib/dashboard/math";
import { debtPaymentSchema } from "@/lib/debts/validation";
import type { DebtRow } from "@/lib/debts/service";
type Account = { id: string; name: string; currency: "MMK" | "THB" | "USD" };
const input =
  "mt-1.5 min-h-11 w-full rounded-xl border border-input bg-card px-3 py-2 text-base text-foreground";
const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-input px-3 py-2 text-sm font-medium disabled:opacity-50";
export function DebtManager({
  debts,
  accounts,
  today,
  initialType = "ALL",
  initialStatus = "OPEN",
}: {
  debts: DebtRow[];
  accounts: Account[];
  today: string;
  initialType?: "ALL" | "PAYABLE" | "RECEIVABLE";
  initialStatus?: "ALL" | "OPEN" | "SETTLED";
}) {
  const { language } = useLanguage();
  const my = language === "my";
  const t = (en: string, mm: string) => (my ? mm : en);
  const money = (value: string, currency: Account["currency"]) =>
    formatCurrencyMoney(value, currency, language, "code");
  const router = useRouter();
  const [kind, setKind] = useState<string>(initialType);
  const [status, setStatus] = useState<string>(initialStatus);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<DebtRow | "new" | null>(null);
  const [paying, setPaying] = useState<DebtRow | null>(null);
  const [confirm, setConfirm] = useState<{ debt: DebtRow; paymentId?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 4000);
    return () => clearTimeout(timer);
  }, [saved]);
  const messages: Record<string, string> = {
    overpayment: t("Amount exceeds the remaining debt.", "ကျန်အကြွေးထက် ပမာဏများနေပါတယ်။"),
    belowPaid: t(
      "Amount cannot be less than payments already recorded.",
      "ပေးဆပ်ပြီးငွေထက် မူရင်းအကြွေး လျှော့မရပါ။",
    ),
    invalidAccount: t(
      "Choose an active account in the same currency.",
      "ငွေကြေးတူညီသော Account ကို ရွေးပါ။",
    ),
    hasPayments: t(
      "Reverse active payments before deleting this debt.",
      "အကြွေးမဖျက်ခင် ပေးဆပ်မှုများကို ပြန်ပယ်ဖျက်ပါ။",
    ),
    conflict: t(
      "This record changed. Refresh and try again.",
      "စာရင်းပြောင်းလဲထားပါတယ်။ Refresh လုပ်ပြီး ပြန်ကြိုးစားပါ။",
    ),
    invalidDate: t(
      "Check the date. Payments must be between the debt date and today.",
      "ရက်စွဲစစ်ပါ။ ပေးဆပ်ရက်သည် အကြွေးစရက်မှ ယနေ့အတွင်း ဖြစ်ရပါမယ်။",
    ),
  };
  const write = async (url: string, method: string, data?: unknown) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
      });
      if (!res.ok) {
        const body = await res.json();
        throw new Error(
          messages[body.code] ??
            t(
              "Could not save. Check your entries and try again.",
              "သိမ်းမရပါ။ ဖြည့်ထားသည်များ စစ်ပြီး ပြန်ကြိုးစားပါ။",
            ),
        );
      }
      setEditing(null);
      setPaying(null);
      setConfirm(null);
      setSaved(true);
      router.refresh();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Could not save.", "သိမ်းမရပါ။"));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const summaryTypes = (["PAYABLE", "RECEIVABLE"] as const).filter((type) =>
    debts.some((d) => d.type === type && new Money(d.remaining).gt(0)),
  );
  const filtered = debts.filter(
    (d) =>
      (kind === "ALL" || d.type === kind) &&
      (status === "ALL" ||
        (status === "OPEN" ? new Money(d.remaining).gt(0) : new Money(d.remaining).eq(0))) &&
      `${d.person} ${d.note}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{t("Debts", "အကြွေးစာရင်း")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t(
              "Track what you owe and what others owe you.",
              "ပေးရန်နှင့် ရရန်အကြွေးများကို မှတ်တမ်းတင်ပါ။",
            )}
          </p>
        </div>
        <button
          className={`${button} bg-emerald-800 text-white`}
          onClick={() => {
            setError("");
            setEditing("new");
          }}
        >
          <Plus size={18} />
          {t("New debt", "အကြွေးအသစ်")}
        </button>
      </header>
      {summaryTypes.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          {summaryTypes.map((type) => (
            <section
              key={type}
              aria-label={type === "PAYABLE" ? "To pay" : "To receive"}
              className="min-w-0 scroll-mt-32 rounded-2xl border bg-card p-4 target:ring-2 target:ring-emerald-600"
            >
              <h2 className="text-sm text-muted-foreground">
                {type === "PAYABLE" ? t("To pay", "ပေးရန်အကြွေး") : t("To receive", "ရရန်အကြွေး")}
              </h2>
              <div className="mt-3 space-y-2">
                {(["MMK", "THB", "USD"] as const).flatMap((currency) => {
                  const rows = debts.filter(
                    (d) =>
                      d.type === type && d.currency === currency && new Money(d.remaining).gt(0),
                  );
                  if (!rows.length) return [];
                  const total = rows.reduce((sum, d) => sum.add(d.remaining), new Money(0));
                  return (
                    <p
                      key={currency}
                      className={`break-words font-semibold ${type === "PAYABLE" ? "text-rose-700 dark:text-rose-300" : "text-emerald-700 dark:text-emerald-300"}`}
                    >
                      {money(total.toFixed(2), currency)}
                    </p>
                  );
                })}
                {!debts.some((d) => d.type === type && new Money(d.remaining).gt(0)) && (
                  <p className="text-lg font-semibold">—</p>
                )}
              </div>
            </section>
          ))}
        </div>
      )}
      <div className="grid gap-3 rounded-2xl border bg-card p-3 sm:grid-cols-3">
        <label className="text-xs">
          {t("Type", "အမျိုးအစား")}
          <ComboBox
            aria-label="Debt type filter"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            className={input}
          >
            <option value="ALL">{t("All", "အားလုံး")}</option>
            <option value="PAYABLE">{t("To pay", "ပေးရန်")}</option>
            <option value="RECEIVABLE">{t("To receive", "ရရန်")}</option>
          </ComboBox>
        </label>
        <label className="text-xs">
          {t("Status", "အခြေအနေ")}
          <ComboBox
            aria-label="Debt status filter"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className={input}
          >
            <option value="OPEN">{t("Outstanding", "ကျန်ရှိ")}</option>
            <option value="SETTLED">{t("Settled", "ရှင်းပြီး")}</option>
            <option value="ALL">{t("All", "အားလုံး")}</option>
          </ComboBox>
        </label>
        <label className="text-xs">
          {t("Search", "ရှာရန်")}
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={input}
          />
        </label>
      </div>
      {!editing && !paying && !confirm && error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="flex items-center gap-2 text-sm text-emerald-700">
          <CheckCircle2 size={16} />
          {t("Saved.", "သိမ်းပြီးပါပြီ။")}
        </p>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">
        {t(
          "Debt payments appear here and in Transactions. They change account balances and are excluded from income and expense totals.",
          "အကြွေးပေးဆပ်/ပြန်ရငွေကို ဤနေရာနှင့် Transactions တွင် ကြည့်နိုင်သည်။ Account လက်ကျန်ကို ပြောင်းပြီး ဝင်ငွေ/ထွက်ငွေ စုစုပေါင်းတွင် မထည့်တွက်ပါ။",
        )}
      </p>
      {!filtered.length && (
        <div className="rounded-2xl border bg-card p-8 text-center text-sm text-muted-foreground">
          {t(
            "No matching debts. Add one to get started.",
            "ကိုက်ညီသော အကြွေးစာရင်းမရှိပါ။ အကြွေးအသစ် ထည့်နိုင်ပါတယ်။",
          )}
        </div>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {filtered.map((debt) => {
          const remaining = new Money(debt.remaining);
          const settled = remaining.eq(0);
          const overdue = !settled && debt.dueDate && debt.dueDate < today;
          return (
            <article
              key={debt.id}
              id={`debt-${debt.id}`}
              aria-label={debt.person}
              className="min-w-0 scroll-mt-32 rounded-2xl border bg-card p-4 target:ring-2 target:ring-emerald-600"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="break-words font-semibold">{debt.person}</h2>
                  <p
                    className={`mt-1 text-xs ${debt.type === "PAYABLE" ? "text-rose-700 dark:text-rose-300" : "text-emerald-700 dark:text-emerald-300"}`}
                  >
                    {debt.type === "PAYABLE" ? t("To pay", "ပေးရန်") : t("To receive", "ရရန်")} ·{" "}
                    {settled
                      ? t("Settled", "ရှင်းပြီး")
                      : overdue
                        ? t("Overdue", "ရက်ကျော်နေ")
                        : t("Outstanding", "ကျန်ရှိ")}
                  </p>
                </div>
                <button
                  aria-label={t("Edit debt", "အကြွေးပြင်ရန်")}
                  className={button}
                  onClick={() => {
                    setError("");
                    setEditing(debt);
                  }}
                >
                  <Pencil size={16} />
                </button>
              </div>
              <p className="mt-4 break-words text-xl font-semibold">
                {money(debt.remaining, debt.currency)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{t("Remaining", "ကျန်ငွေ")}</p>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <dt className="text-muted-foreground">{t("Original", "မူရင်းအကြွေး")}</dt>
                  <dd className="mt-1 break-words">{money(debt.amount, debt.currency)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">
                    {t("Paid / collected", "ပေးဆပ်/ပြန်ရပြီး")}
                  </dt>
                  <dd className="mt-1 break-words">{money(debt.paid, debt.currency)}</dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-muted-foreground">
                {debt.date}
                {debt.dueDate && ` · ${t("Due", "သတ်မှတ်ရက်")} ${debt.dueDate}`}
              </p>
              {debt.note && (
                <p className="mt-2 whitespace-pre-wrap break-words text-sm">{debt.note}</p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {!settled && (
                  <button
                    className={`${button} bg-emerald-800 text-white`}
                    onClick={() => {
                      setError("");
                      setPaying(debt);
                    }}
                  >
                    <HandCoins size={17} />
                    {debt.type === "PAYABLE"
                      ? t("Record payment", "ပေးဆပ်ငွေမှတ်ရန်")
                      : t("Record collection", "ပြန်ရငွေမှတ်ရန်")}
                  </button>
                )}
                <button
                  className={`${button} text-rose-700`}
                  onClick={() => {
                    setError("");
                    setConfirm({ debt });
                  }}
                >
                  {t("Delete", "ဖျက်ရန်")}
                </button>
              </div>
              <details className="mt-3 border-t pt-2">
                <summary className="min-h-11 cursor-pointer py-3 text-sm">
                  {t("Payment history", "ပေးဆပ်/ပြန်ရ မှတ်တမ်း")} ({debt.payments.length})
                </summary>
                <ul className="divide-y">
                  {debt.payments.map((p) => (
                    <li
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                    >
                      <div className={p.voidedAt ? "text-muted-foreground line-through" : ""}>
                        <p className="font-medium">
                          {money(p.amount, debt.currency)} · {p.account.name}
                        </p>
                        <p className="mt-1">
                          {p.date} {p.voidedAt && t("· Reversed", "· ပယ်ဖျက်ပြီး")}
                        </p>
                        {p.note && <p className="mt-1 break-words">{p.note}</p>}
                      </div>
                      {!p.voidedAt && (
                        <button
                          className={button}
                          onClick={() => {
                            setError("");
                            setConfirm({ debt, paymentId: p.id });
                          }}
                        >
                          {t("Reverse", "ပြန်ပယ်ဖျက်ရန်")}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </details>
            </article>
          );
        })}
      </div>
      {editing && (
        <DebtForm
          row={editing === "new" ? undefined : editing}
          today={today}
          close={() => setEditing(null)}
          busy={busy}
          error={error}
          save={(data) =>
            write(
              editing === "new" ? "/api/debts" : `/api/debts/${editing.id}`,
              editing === "new" ? "POST" : "PATCH",
              data,
            )
          }
        />
      )}
      {paying && (
        <PaymentForm
          row={paying}
          accounts={accounts}
          today={today}
          close={() => setPaying(null)}
          busy={busy}
          error={error}
          save={(data) => write(`/api/debts/${paying.id}/payments`, "POST", data)}
        />
      )}
      {confirm && (
        <DebtDialog
          title={
            confirm.paymentId
              ? t("Reverse payment?", "ပေးဆပ်မှု ပြန်ပယ်ဖျက်မလား?")
              : t("Delete debt?", "အကြွေးစာရင်း ဖျက်မလား?")
          }
          close={() => setConfirm(null)}
          busy={busy}
        >
          <div className="p-4 text-sm">
            <p>
              {confirm.paymentId
                ? t(
                    "The account balance and outstanding debt will be restored.",
                    "Account လက်ကျန်နှင့် ကျန်အကြွေးကို ပြန်ပြင်ပေးပါမယ်။",
                  )
                : t(
                    "Only debts without active payments can be deleted.",
                    "ပေးဆပ်မှုမရှိသော အကြွေးကိုသာ ဖျက်နိုင်ပါတယ်။",
                  )}
            </p>
            {error && (
              <p role="alert" className="mt-3 text-rose-700">
                {error}
              </p>
            )}
          </div>
          <div className="flex justify-end gap-2 border-t p-3">
            <button className={button} disabled={busy} onClick={() => setConfirm(null)}>
              {t("Cancel", "မလုပ်တော့ပါ")}
            </button>
            <button
              className={`${button} bg-rose-700 text-white`}
              disabled={busy}
              onClick={() =>
                write(
                  confirm.paymentId
                    ? `/api/debts/${confirm.debt.id}/payments/${confirm.paymentId}`
                    : `/api/debts/${confirm.debt.id}`,
                  "DELETE",
                  confirm.paymentId ? undefined : { version: confirm.debt.version },
                )
              }
            >
              {t("Confirm", "အတည်ပြုမည်")}
            </button>
          </div>
        </DebtDialog>
      )}
    </div>
  );
}

function PaymentForm({
  row,
  accounts,
  today,
  close,
  save,
  busy,
  error,
}: {
  row: DebtRow;
  accounts: Account[];
  today: string;
  close: () => void;
  save: (data: unknown) => Promise<boolean>;
  busy: boolean;
  error: string;
}) {
  const { language } = useLanguage();
  const t = (en: string, mm: string) => (language === "my" ? mm : en);
  const matching = accounts.filter((a) => a.currency === row.currency);
  const [key] = useState(() => crypto.randomUUID());
  const [invalid, setInvalid] = useState(false);
  const title =
    row.type === "PAYABLE"
      ? t("Record payment", "ပေးဆပ်ငွေမှတ်ရန်")
      : t("Record collection", "ပြန်ရငွေမှတ်ရန်");
  return (
    <DebtDialog title={title} close={close} busy={busy}>
      <form
        className="flex min-h-0 flex-1 flex-col overflow-hidden"
        onSubmit={async (e) => {
          e.preventDefault();
          const result = debtPaymentSchema.safeParse({
            ...Object.fromEntries(new FormData(e.currentTarget)),
            requestKey: key,
          });
          if (!result.success || new Money(result.data.amount).gt(row.remaining)) {
            setInvalid(true);
            return;
          }
          setInvalid(false);
          await save(result.data);
        }}
      >
        <div data-entry-scroll className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          <p className="font-medium">{row.person}</p>
          <p className="text-sm text-muted-foreground">
            {t("Remaining", "ကျန်ငွေ")}:{" "}
            {formatCurrencyMoney(row.remaining, row.currency, language, "code")}
          </p>
          <p className="text-xs text-muted-foreground">
            {row.type === "PAYABLE"
              ? t(
                  "This amount will be deducted from your account.",
                  "ဤငွေပမာဏကို Account မှ လျှော့ပါမယ်။",
                )
              : t(
                  "This amount will be added to your account.",
                  "ဤငွေပမာဏကို Account သို့ ပေါင်းထည့်ပါမယ်။",
                )}
          </p>
          <fieldset disabled={busy} className="space-y-4">
            <label className="block text-sm">
              {t("Account", "အကောင့်")}
              <ComboBox
                aria-label="Account"
                name="accountId"
                defaultValue={matching[0]?.id ?? ""}
                className={input}
              >
                {matching.length ? (
                  matching.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} · {currencyOptionLabel(a.currency)}
                    </option>
                  ))
                ) : (
                  <option value="">{t("No matching account", "သက်ဆိုင်ရာ Account မရှိပါ")}</option>
                )}
              </ComboBox>
            </label>
            {!matching.length && (
              <Link href="/settings/accounts" className="text-sm text-emerald-700 underline">
                {t("Add an account first", "Account အရင်ထည့်ပါ")}
              </Link>
            )}
            <label className="block text-sm">
              {t("Amount", "ပမာဏ")}
              <input
                name="amount"
                inputMode="decimal"
                required
                defaultValue={row.remaining}
                className={input}
              />
            </label>
            <label className="block text-sm">
              {t("Date", "ရက်စွဲ")}
              <input
                type="date"
                name="date"
                min={row.date}
                max={today}
                defaultValue={today}
                required
                className={input}
              />
            </label>
            <label className="block text-sm">
              {t("Note", "မှတ်ချက်")}
              <textarea name="note" maxLength={500} rows={2} className={input} />
            </label>
          </fieldset>
          {invalid && (
            <p role="alert" className="text-sm text-rose-700">
              {t(
                "Enter a valid amount up to the remaining debt and check the fields.",
                "ကျန်ငွေထက် မကျော်သော မှန်ကန်သည့်ပမာဏ ထည့်ပြီး အချက်များကို စစ်ပါ။",
              )}
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-rose-700">
              {error}
            </p>
          )}
        </div>
        <div className="flex shrink-0 justify-end gap-2 border-t bg-card p-3">
          <button type="button" disabled={busy} onClick={close} className={button}>
            {t("Cancel", "မလုပ်တော့ပါ")}
          </button>
          <button
            type="submit"
            disabled={busy || !matching.length}
            className={`${button} bg-emerald-800 text-white`}
          >
            {busy ? t("Saving…", "သိမ်းနေသည်…") : t("Save payment", "သိမ်းမည်")}
          </button>
        </div>
      </form>
    </DebtDialog>
  );
}

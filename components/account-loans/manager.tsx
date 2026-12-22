"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Plus, HandCoins } from "lucide-react";
import { useLanguage } from "@/components/auth/language";
import { ComboBox } from "@/components/ui/combo-box";
import { DebtDialog } from "@/components/debts/debt-dialog";
import { usePageAddAction } from "@/components/dashboard/page-add-action";
import { currencyOptionLabel, formatCurrencyMoney } from "@/lib/currency-display";
import { Money } from "@/lib/dashboard/math";
import { accountLoanSchema, accountLoanPaymentSchema } from "@/lib/account-loans/validation";
import type { AccountLoanRow } from "@/lib/account-loans/service";

type Account = { id: string; name: string; currency: "MMK" | "THB" | "USD"; balance: string };
const input = "mt-1.5 min-h-11 w-full rounded-xl border border-input bg-card px-3 py-2 text-base";
const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-input px-3 py-2 text-sm disabled:opacity-50";

export function AccountLoansManager({
  loans,
  accounts,
  today,
  initialNew = false,
  initialStatus = "OPEN",
}: {
  loans: AccountLoanRow[];
  accounts: Account[];
  today: string;
  initialNew?: boolean;
  initialStatus?: "OPEN" | "SETTLED" | "ALL";
}) {
  const { language } = useLanguage();
  const t = (en: string, mm: string) => (language === "my" ? mm : en);
  const router = useRouter();
  const money = (v: string, c: Account["currency"]) => formatCurrencyMoney(v, c, language);
  const [form, setForm] = useState<"new" | AccountLoanRow | null>(initialNew ? "new" : null);
  const [confirm, setConfirm] = useState<{ loan: AccountLoanRow; paymentId?: string } | null>(null);
  const [status, setStatus] = useState<string>(initialStatus);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(false);
  usePageAddAction("/debts", t("New account loan", "Account ချေးငွေအသစ်"), () => {
    setError("");
    setForm("new");
  });
  const write = async (url: string, method: string, data?: unknown) => {
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        ...(data ? { body: JSON.stringify(data) } : {}),
      });
      if (!res.ok) {
        const body = await res.json();
        const messages: Record<string, string> = {
          insufficientFunds: t(
            "The paying account does not have enough money.",
            "ပေးမည့် Account တွင် လက်ကျန်ငွေ မလုံလောက်ပါ။",
          ),
          overpayment: t("Amount exceeds the remaining loan.", "ကျန်အကြွေးထက် ပမာဏများနေပါတယ်။"),
          invalidAccount: t(
            "Choose two different active accounts in the same currency.",
            "Currency တူသော Active Account နှစ်ခုကို ရွေးပါ။",
          ),
          invalidDate: t(
            "Check the date. Repayments cannot precede the loan or the latest active repayment.",
            "ရက်စွဲစစ်ပါ။ ချေးရက်၊ နောက်ဆုံးပြန်ဆပ်ရက်ထက် စော၍မရပါ။",
          ),
          hasPayments: t(
            "Reverse repayments before cancelling the loan.",
            "ချေးငွေမပယ်ဖျက်မီ ပြန်ဆပ်မှုများကို ပြန်ပယ်ဖျက်ပါ။",
          ),
          conflict: t(
            "This record changed. Refresh and try again.",
            "မှတ်တမ်းပြောင်းထားပါတယ်။ Refresh လုပ်ပြီး ပြန်ကြိုးစားပါ။",
          ),
        };
        throw new Error(
          messages[body.code] ??
            t(
              "Could not save. Check your entries and try again.",
              "သိမ်းမရပါ။ ဖြည့်ထားသည်များစစ်ပြီး ပြန်ကြိုးစားပါ။",
            ),
        );
      }
      setForm(null);
      setConfirm(null);
      setSaved(true);
      router.replace("/debts?view=accounts", { scroll: false });
      router.refresh();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Could not save.", "သိမ်းမရပါ။"));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const visible = loans.filter(
    (loan) =>
      status === "ALL" ||
      (status === "OPEN" ? new Money(loan.remaining).gt(0) : new Money(loan.remaining).isZero()),
  );
  return (
    <section className="space-y-5" aria-label="Account loans">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">
            {t("Account loans", "Account အချင်းချင်း ချေးငွေ")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              "Lend and repay between your accounts. Income and expenses stay separate.",
              "Account အချင်းချင်း ချေး/ပြန်ဆပ်ရန်။ Income/Expense ထဲ မတွက်ပါ။",
            )}
          </p>
        </div>
        <button
          className={`${button} bg-emerald-800 text-white`}
          onClick={() => {
            setError("");
            setForm("new");
          }}
        >
          <Plus size={18} />
          {t("New account loan", "Account ချေးငွေအသစ်")}
        </button>
      </div>
      {saved && (
        <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">
          {t(
            "Saved. Account balances and remaining loan updated.",
            "သိမ်းပြီးပါပြီ။ လက်ကျန်နဲ့ ကျန်အကြွေး ပြောင်းပြီးပါပြီ။",
          )}
        </p>
      )}
      {error && !form && !confirm && (
        <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      <label className="block max-w-xs text-sm">
        {t("Status", "အခြေအနေ")}
        <ComboBox className={input} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="OPEN">{t("Outstanding", "ဆပ်ရန်ကျန်")}</option>
          <option value="SETTLED">{t("Settled", "ဆပ်ပြီး")}</option>
          <option value="ALL">{t("All", "အားလုံး")}</option>
        </ComboBox>
      </label>
      {!visible.length && (
        <div className="rounded-2xl border bg-card p-6 text-sm text-muted-foreground">
          {t("No account loans here yet.", "Account ချေးငွေ မရှိသေးပါ။")}
        </div>
      )}
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        {visible.map((loan) => (
          <article
            key={loan.id}
            id={`loan-${loan.id}`}
            aria-label={`${loan.borrower.name} owes ${loan.lender.name}`}
            className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-5"
          >
            <div className="flex min-w-0 items-start gap-3">
              <HandCoins className="mt-1 size-5 shrink-0 text-emerald-700" />
              <div className="min-w-0 flex-1">
                <h2 className="break-words font-semibold">
                  {loan.borrower.name} → {loan.lender.name}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {t("Repayment direction", "ပြန်ဆပ်ရန် လမ်းကြောင်း")} · {loan.date}
                </p>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">{t("Remaining", "ကျန်အကြွေး")}</dt>
                <dd className="mt-1 break-words text-lg font-semibold">
                  {money(loan.remaining, loan.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">
                  {t("Repaid / Original", "ဆပ်ပြီး / မူရင်း")}
                </dt>
                <dd className="mt-1 break-words">
                  {money(loan.paid, loan.currency)} / {money(loan.amount, loan.currency)}
                </dd>
              </div>
            </dl>
            {loan.dueDate && (
              <p className="text-xs text-muted-foreground">
                {t("Due date", "နောက်ဆုံးဆပ်ရက်")}: {loan.dueDate}
              </p>
            )}
            {loan.note && <p className="break-words text-sm">{loan.note}</p>}
            {new Money(loan.remaining).gt(0) && (
              <div className="space-y-2 rounded-xl bg-muted/60 p-3 text-sm">
                <p>
                  {loan.borrower.name}: {t("Available balance", "လက်ကျန်")}{" "}
                  {money(loan.borrower.balance, loan.currency)}
                </p>
                {new Money(loan.borrower.balance).gt(0) && (
                  <p className="text-xs text-muted-foreground">
                    {t(
                      "You can repay all or part of this loan. Nothing is deducted automatically.",
                      "အပြည့် သို့မဟုတ် အရစ်ကျ ဆပ်နိုင်ပါတယ်။ အလိုအလျောက် ငွေမနှုတ်ပါ။",
                    )}
                  </p>
                )}
                <button
                  className={`${button} bg-emerald-800 text-white`}
                  disabled={busy || loan.borrower.isArchived || loan.lender.isArchived}
                  onClick={() => {
                    setError("");
                    setForm(loan);
                  }}
                >
                  {t("Repay", "ပြန်ဆပ်မယ်")}
                </button>
                {(loan.borrower.isArchived || loan.lender.isArchived) && (
                  <p>
                    {t(
                      "Restore archived accounts before repaying.",
                      "ပြန်ဆပ်ရန် Archived Account များကို Restore လုပ်ပါ။",
                    )}
                  </p>
                )}
              </div>
            )}
            <details className="text-sm">
              <summary className="cursor-pointer py-2">
                {t("Repayment history", "ပြန်ဆပ်မှတ်တမ်းများ")} ({loan.payments.length})
              </summary>
              <ul className="divide-y">
                {loan.payments.map((p) => (
                  <li key={p.id} className="space-y-1 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        {p.date} · {money(p.amount, loan.currency)}
                      </span>
                      {p.voidedAt ? (
                        <span className="text-muted-foreground">
                          {t("Reversed", "ပယ်ဖျက်ပြီး")}
                        </span>
                      ) : (
                        <button
                          className={button}
                          disabled={busy}
                          onClick={() => {
                            setError("");
                            setConfirm({ loan, paymentId: p.id });
                          }}
                        >
                          {t("Reverse", "ပြန်ပယ်ဖျက်ရန်")}
                        </button>
                      )}
                    </div>
                    {p.note && (
                      <p className="break-words text-xs text-muted-foreground">{p.note}</p>
                    )}
                  </li>
                ))}
              </ul>
            </details>
            {new Money(loan.paid).isZero() && (
              <button
                className={`${button} text-rose-700 dark:text-rose-300`}
                disabled={busy}
                onClick={() => {
                  setError("");
                  setConfirm({ loan });
                }}
              >
                {t("Cancel loan", "ချေးငွေ ပယ်ဖျက်ရန်")}
              </button>
            )}
          </article>
        ))}
      </div>
      {form && (
        <LoanForm
          key={form === "new" ? "new" : form.id}
          loan={form === "new" ? undefined : form}
          accounts={accounts}
          today={today}
          busy={busy}
          error={error}
          close={() => setForm(null)}
          save={(data) =>
            write(
              form === "new" ? "/api/account-loans" : `/api/account-loans/${form.id}/payments`,
              "POST",
              data,
            )
          }
        />
      )}
      {confirm && (
        <DebtDialog
          title={t("Confirm reversal", "ပယ်ဖျက်မှု အတည်ပြုရန်")}
          busy={busy}
          close={() => setConfirm(null)}
        >
          <div className="space-y-4 p-4">
            <p>
              {confirm.paymentId
                ? t(
                    "Reverse this repayment and restore the outstanding loan? Money moves back to the borrowing account.",
                    "ပြန်ဆပ်မှုကို ပယ်ဖျက်ပြီး ငွေကို ချေးယူသည့် Account သို့ ပြန်ပို့မည်လား။",
                  )
                : t(
                    "Cancel this loan and return the full amount to the lending account? The borrower must have enough money.",
                    "ချေးငွေကို ပယ်ဖျက်ပြီး မူရင်း Account သို့ ငွေပြန်ပို့မည်လား။ ချေးယူသည့် Account တွင် ငွေလုံလောက်ရပါမည်။",
                  )}
            </p>
            {error && (
              <p role="alert" className="text-rose-700">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-3">
              <button className={button} disabled={busy} onClick={() => setConfirm(null)}>
                {t("Cancel", "မလုပ်တော့ပါ")}
              </button>
              <button
                className={`${button} bg-rose-700 text-white`}
                disabled={busy}
                onClick={() =>
                  write(
                    confirm.paymentId
                      ? `/api/account-loans/${confirm.loan.id}/payments/${confirm.paymentId}`
                      : `/api/account-loans/${confirm.loan.id}`,
                    "DELETE",
                    confirm.paymentId ? undefined : { version: confirm.loan.version },
                  )
                }
              >
                {t("Confirm", "အတည်ပြုမယ်")}
              </button>
            </div>
          </div>
        </DebtDialog>
      )}
    </section>
  );
}

function LoanForm({
  loan,
  accounts,
  today,
  busy,
  error,
  close,
  save,
}: {
  loan?: AccountLoanRow;
  accounts: Account[];
  today: string;
  busy: boolean;
  error: string;
  close: () => void;
  save: (data: unknown) => Promise<boolean>;
}) {
  const { language } = useLanguage();
  const t = (en: string, mm: string) => (language === "my" ? mm : en);
  const [key] = useState(() => crypto.randomUUID());
  const [lender, setLender] = useState(accounts[0]?.id ?? ""),
    [borrower, setBorrower] = useState("");
  const [invalid, setInvalid] = useState("");
  const source = accounts.find((a) => a.id === lender);
  const currency = loan?.currency ?? source?.currency ?? "MMK";
  const candidates = accounts.filter((a) => a.id !== lender && a.currency === currency);
  const min = loan
    ? loan.payments
        .filter((p) => !p.voidedAt)
        .reduce((latest, p) => (p.date > latest ? p.date : latest), loan.date)
    : undefined;
  return (
    <DebtDialog
      title={
        loan
          ? t("Repay account loan", "Account ချေးငွေ ပြန်ဆပ်ရန်")
          : t("New account loan", "Account ချေးငွေအသစ်")
      }
      busy={busy}
      close={close}
    >
      <form
        noValidate
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const fields = Object.fromEntries(new FormData(e.currentTarget));
          const data = loan
            ? { ...fields, requestKey: key }
            : { ...fields, lenderAccountId: lender, borrowerAccountId: borrower, requestKey: key };
          const parsed = (loan ? accountLoanPaymentSchema : accountLoanSchema).safeParse(data);
          if (!parsed.success) {
            setInvalid(
              t("Check accounts, amount and dates.", "Account၊ ပမာဏနဲ့ ရက်စွဲများကို စစ်ပါ။"),
            );
            return;
          }
          setInvalid("");
          await save(parsed.data);
        }}
      >
        <div data-entry-scroll className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          <p className="text-sm text-muted-foreground">
            {loan
              ? `${loan.borrower.name} → ${loan.lender.name}`
              : t(
                  "The lender's balance decreases and the borrower's balance increases. This is not income or expense.",
                  "ချေးပေး Account လက်ကျန်လျော့ပြီး ချေးယူ Account လက်ကျန်တိုးမည်။ Income/Expense မဟုတ်ပါ။",
                )}
          </p>
          {loan && (
            <p className="font-semibold">
              {t("Remaining", "ကျန်အကြွေး")}:{" "}
              {formatCurrencyMoney(loan.remaining, loan.currency, language)}
            </p>
          )}
          <fieldset disabled={busy} className="space-y-4">
            {!loan && (
              <>
                <label className="block text-sm">
                  {t("Lending account", "ချေးပေးမည့် Account")}
                  <ComboBox
                    value={lender}
                    onChange={(e) => {
                      setLender(e.target.value);
                      setBorrower("");
                    }}
                    className={input}
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} · {currencyOptionLabel(a.currency)}
                      </option>
                    ))}
                  </ComboBox>
                </label>
                {source && (
                  <p className="text-xs text-muted-foreground">
                    {t("Available balance", "လက်ကျန်")}:{" "}
                    {formatCurrencyMoney(source.balance, source.currency, language)}
                  </p>
                )}
                <label className="block text-sm">
                  {t("Borrowing account", "ချေးယူမည့် Account")}
                  <ComboBox
                    value={borrower}
                    onChange={(e) => setBorrower(e.target.value)}
                    className={input}
                  >
                    <option value="">{t("Choose an account", "Account ရွေးပါ")}</option>
                    {candidates.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} · {currencyOptionLabel(a.currency)}
                      </option>
                    ))}
                  </ComboBox>
                </label>
                {!candidates.length && (
                  <p className="text-sm text-amber-700">
                    {t(
                      "Add another account in the same currency in Settings → Accounts.",
                      "Settings → Accounts မှာ Currency တူသော အခြား Account ထည့်ပါ။",
                    )}
                  </p>
                )}
              </>
            )}
            <label className="block text-sm">
              {t("Amount", "ပမာဏ")} ({currencyOptionLabel(currency)})
              <input
                name="amount"
                inputMode="decimal"
                defaultValue={loan?.remaining ?? ""}
                className={input}
              />
            </label>
            <label className="block text-sm">
              {t("Date", "ရက်စွဲ")}
              <input
                name="date"
                type="date"
                min={min}
                max={today}
                defaultValue={today}
                className={input}
              />
            </label>
            {!loan && (
              <label className="block text-sm">
                {t("Due date (optional)", "ပြန်ဆပ်ရက် (မဖြစ်မနေ မလိုပါ)")}
                <input name="dueDate" type="date" className={input} />
              </label>
            )}
            <label className="block text-sm">
              {t("Note (optional)", "မှတ်ချက် (မဖြစ်မနေ မလိုပါ)")}
              <textarea name="note" maxLength={500} rows={2} className={input} />
            </label>
          </fieldset>
          {(error || invalid) && (
            <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
              {error || invalid}
            </p>
          )}
        </div>
        <div data-entry-actions className="flex shrink-0 justify-end gap-3 border-t bg-card p-4">
          <button type="button" disabled={busy} className={button} onClick={close}>
            {t("Cancel", "မလုပ်တော့ပါ")}
          </button>
          <button
            disabled={busy || (!loan && !candidates.length)}
            className={`${button} bg-emerald-800 text-white`}
          >
            {busy
              ? t("Saving…", "သိမ်းနေသည်…")
              : loan
                ? t("Save repayment", "ပြန်ဆပ်ငွေ သိမ်းမယ်")
                : t("Lend money", "ငွေချေးပေးမယ်")}
            <ArrowRight size={16} />
          </button>
        </div>
      </form>
    </DebtDialog>
  );
}

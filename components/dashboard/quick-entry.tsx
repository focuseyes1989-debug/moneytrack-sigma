"use client";
import { currencyFlag } from "@/lib/currency-display";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Plus, X } from "lucide-react";
import type { ActionOptions, Currency } from "@/lib/dashboard/types";
import { saveQuickEntry, prepareQuickEntryAccount } from "@/app/dashboard/actions";
import { TransferRate } from "@/components/transactions/transfer-rate";
import { useDashboardLanguage } from "./messages";
import { SectionHeading, panelClass } from "./ui";

import { TransactionCategoryPicker } from "@/components/categories/transaction-category-picker";

type Kind = "INCOME" | "EXPENSE" | "TRANSFER";
const subscribeToHydration = () => () => {};
const QuickContext = createContext<{ open: (kind?: Kind) => void; ready: boolean }>({
  open: () => {},
  ready: false,
});
export const useQuickEntry = () => useContext(QuickContext);
const control =
  "mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";

function ActionChooser({ choose, close }: { choose: (kind: Kind) => void; close: () => void }) {
  const { d } = useDashboardLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      onClose={() => {
        if (!dialog.current?.open) close();
      }}
      aria-labelledby="quick-action-title"
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white p-5 text-slate-900 shadow-2xl backdrop:bg-slate-950/50 dark:bg-slate-900 dark:text-slate-100"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id="quick-action-title" className="font-semibold">
          {d("quickAdd")}
        </h2>
        <button
          type="button"
          aria-label={d("close")}
          onClick={() => dialog.current?.close()}
          className="rounded-lg p-2"
        >
          <X size={20} />
        </button>
      </div>
      <div className="grid gap-3">
        {(
          [
            ["INCOME", "addIncome", ArrowDownLeft, "text-emerald-700 dark:text-emerald-400"],
            ["EXPENSE", "addExpense", ArrowUpRight, "text-rose-700 dark:text-rose-400"],
            ["TRANSFER", "transfer", ArrowLeftRight, "text-blue-700 dark:text-blue-400"],
          ] as const
        ).map(([kind, label, Icon, tone]) => (
          <button
            key={kind}
            type="button"
            onClick={() => choose(kind)}
            className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 text-left hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <Icon size={22} className={tone} aria-hidden="true" />
            {d(label)}
          </button>
        ))}
      </div>
    </dialog>
  );
}

function EntryDialog({
  kind,
  options,
  currency,
  today,
  close,
  saved,
}: {
  kind: Kind;
  options: ActionOptions;
  currency: Currency;
  today: string;
  close: () => void;
  saved: () => void;
}) {
  const { d } = useDashboardLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const [accountId, setAccountId] = useState(
    options.accounts.find((account) => account.currency === currency)?.id ??
      options.accounts[0]?.id ??
      "",
  );
  const [selectedCurrency, setSelectedCurrency] = useState<Currency>(
    options.accounts.find((account) => account.id === accountId)?.currency ?? currency,
  );
  const [createdAccounts, setCreatedAccounts] = useState<ActionOptions["accounts"]>([]);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const allAccounts = [
    ...options.accounts,
    ...createdAccounts.filter(
      (account) => !options.accounts.some((item) => item.id === account.id),
    ),
  ];
  const accounts = allAccounts.filter((account) => account.currency === selectedCurrency);
  const [categoryId, setCategoryId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [rate, setRate] = useState("");
  const [rateInverse, setRateInverse] = useState(false);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"invalidEntry" | "failed" | "">("");
  const [requestKey] = useState(() => crypto.randomUUID());
  useEffect(() => {
    if (kind === "TRANSFER") return;
    const matching = [...options.accounts, ...createdAccounts].filter(
      (a) => a.currency === selectedCurrency,
    );
    if (matching.length) {
      setAccountId((previous) =>
        matching.some((a) => a.id === previous) ? previous : matching[0].id,
      );
      setCreatingAccount(false);
      return;
    }
    let cancelled = false;
    setCreatingAccount(true);
    setError("");
    void prepareQuickEntryAccount(selectedCurrency)
      .then((result) => {
        if (cancelled) return;
        if (result.ok) {
          setCreatedAccounts((rows) => [
            ...rows.filter((a) => a.id !== result.account.id),
            result.account,
          ]);
          setAccountId(result.account.id);
        } else setError("failed");
      })
      .catch(() => {
        if (!cancelled) setError("failed");
      })
      .finally(() => {
        if (!cancelled) setCreatingAccount(false);
      });
    return () => {
      cancelled = true;
    };
  }, [kind, selectedCurrency, options.accounts, createdAccounts]);
  const source = accounts.find((account) => account.id === accountId);
  const targets = allAccounts.filter((account) => account.id !== accountId);
  const target = targets.find((account) => account.id === toAccountId) ?? targets[0];
  const categories = options.categories.filter((category) => category.type === kind);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  const unavailable =
    !source || (kind === "TRANSFER" ? targets.length === 0 : categories.length === 0);
  const title = d(
    kind === "TRANSFER" ? "transfer" : kind === "INCOME" ? "addIncome" : "addExpense",
  );
  return (
    <dialog
      ref={dialog}
      onClose={() => {
        if (!dialog.current?.open) close();
      }}
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
      aria-labelledby="entry-title"
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl backdrop:bg-slate-950/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id="entry-title" className="text-lg font-semibold leading-loose">
          {title}
        </h2>
        <button
          type="button"
          disabled={busy}
          aria-label={d("close")}
          onClick={() => dialog.current?.close()}
          className="rounded-lg p-2 text-slate-500"
        >
          <X size={18} />
        </button>
      </div>
      {kind === "TRANSFER" && (
        <p className="mt-3 text-xs leading-loose text-slate-500 dark:text-slate-400">
          {d("transferHint")}
        </p>
      )}
      <form
        className="mt-5 space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          const data = new FormData(event.currentTarget);
          setBusy(true);
          setError("");
          try {
            const result = await saveQuickEntry({ ...Object.fromEntries(data), kind, requestKey });
            if (result.ok) saved();
            else setError(result.code === "invalidEntry" ? "invalidEntry" : "failed");
          } catch {
            setError("failed");
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy} className="space-y-4">
          <label className="block min-w-0 text-sm">
            {d("currency")}
            <select
              name="currency"
              aria-label={d("currency")}
              value={selectedCurrency}
              onChange={(event) => {
                setRate("");
                const next = event.target.value as Currency;
                setSelectedCurrency(next);
                setAccountId(allAccounts.find((account) => account.currency === next)?.id ?? "");
                setCreatingAccount(false);
                setError("");
              }}
              className={control}
            >
              {["MMK", "THB", "USD"].map((code) => (
                <option key={code} value={code} aria-label={code}>
                  {currencyFlag(code)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            {d(kind === "TRANSFER" ? "from" : "account")}
            <select
              name="accountId"
              aria-label={d(kind === "TRANSFER" ? "from" : "account")}
              value={accountId}
              onChange={(event) => {
                setAccountId(event.target.value);
                setRate("");
              }}
              required
              className={control}
            >
              {!accounts.length && (
                <option value="">{d(creatingAccount ? "creatingAccount" : "noAccounts")}</option>
              )}
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name} · {currencyFlag(account.currency)}
                </option>
              ))}
            </select>
          </label>
          {kind === "TRANSFER" ? (
            <label className="block text-sm">
              {d("to")}
              <select
                key={accountId}
                name="toAccountId"
                value={target?.id ?? ""}
                onChange={(event) => {
                  setToAccountId(event.target.value);
                  setRate("");
                }}
                aria-label={d("to")}
                required
                className={control}
              >
                {targets.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name} · {currencyFlag(account.currency)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <TransactionCategoryPicker
              categories={options.categories}
              kind={kind}
              value={categoryId}
              onChange={setCategoryId}
              className={control}
              disabled={busy}
            />
          )}
          <label className="block text-sm">
            {d("amount")} <span className="text-slate-500">({currencyFlag(selectedCurrency)})</span>
            <input
              name="amount"
              onChange={(event) => setAmount(event.target.value)}
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              required
              pattern="(?:0|[1-9][0-9]{0,17})(?:\.[0-9]{1,2})?"
              autoComplete="off"
              className={control}
            />
          </label>
          {kind === "TRANSFER" && (
            <TransferRate
              from={selectedCurrency}
              to={target?.currency}
              amount={amount}
              rate={rate}
              inverse={rateInverse}
              onChange={(value, inverse) => {
                setRate(value);
                setRateInverse(inverse);
              }}
              className={control}
            />
          )}
          <label className="block text-sm">
            {d("date")}
            <input
              name="date"
              type="date"
              defaultValue={today}
              max={today}
              required
              className={control}
            />
            <span className="mt-2 block text-xs leading-loose text-slate-500 dark:text-slate-400">
              {d("dateHint")}
            </span>
          </label>
          <label className="block text-sm">
            {d("note")}
            <textarea name="note" maxLength={500} rows={2} className={control} />
          </label>
        </fieldset>
        {unavailable && !creatingAccount && (
          <p className="text-sm leading-loose text-amber-700 dark:text-amber-400">
            {d(
              !source ? "noAccounts" : kind === "TRANSFER" ? "transferUnavailable" : "noCategories",
            )}
            {!source && !creatingAccount && (
              <>
                {" "}
                ({currencyFlag(selectedCurrency)}) ·{" "}
                <Link href="/settings/accounts" className="font-medium underline">
                  {d("addAccount")}
                </Link>
              </>
            )}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm leading-loose text-red-700 dark:text-red-400">
            {d(error)}
          </p>
        )}
        <div className="flex gap-3 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => dialog.current?.close()}
            className="flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm dark:border-slate-700"
          >
            {d("cancel")}
          </button>
          <button
            type="submit"
            disabled={busy || unavailable}
            className="flex-1 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {d(busy ? "saving" : "save")}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function QuickEntryProvider({
  children,
  options,
  currency,
  today,
}: {
  children: React.ReactNode;
  options: ActionOptions;
  currency: Currency;
  today: string;
}) {
  const ready = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
  const [kind, setKind] = useState<Kind | null>(null);
  const [success, setSuccess] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const { d } = useDashboardLanguage();
  const router = useRouter();
  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(false), 6000);
    return () => clearTimeout(timer);
  }, [success]);
  return (
    <QuickContext.Provider
      value={{
        ready,
        open: (value) => {
          setSuccess(false);
          setChoosing(!value);
          setKind(value ?? null);
        },
      }}
    >
      {children}
      <button
        type="button"
        onClick={() => setChoosing(true)}
        disabled={!ready}
        aria-label={d("quickAdd")}
        className="no-print fixed bottom-6 right-5 z-30 grid h-14 w-14 place-items-center rounded-2xl bg-emerald-800 text-white shadow-lg hover:bg-emerald-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
      >
        <Plus size={26} aria-hidden="true" />
      </button>
      {success && (
        <p
          role="status"
          className="fixed bottom-24 left-4 right-4 z-40 mx-auto max-w-md rounded-xl bg-emerald-900 p-4 text-center text-sm leading-loose text-white shadow-lg"
        >
          {d("saved")}
        </p>
      )}
      {choosing && (
        <ActionChooser
          close={() => setChoosing(false)}
          choose={(value) => {
            setChoosing(false);
            setSuccess(false);
            setKind(value);
          }}
        />
      )}
      {kind && (
        <EntryDialog
          key={kind}
          kind={kind}
          options={options}
          currency={currency}
          today={today}
          close={() => setKind(null)}
          saved={() => {
            setKind(null);
            setSuccess(true);
            router.refresh();
          }}
        />
      )}
    </QuickContext.Provider>
  );
}

export function QuickActions() {
  const { d } = useDashboardLanguage();
  const { open, ready } = useQuickEntry();
  return (
    <section className={`${panelClass} p-5 sm:p-6`}>
      <SectionHeading title={d("quickActions")} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {(
          [
            ["INCOME", "addIncome", ArrowDownLeft, "text-emerald-700 dark:text-emerald-400"],
            ["EXPENSE", "addExpense", ArrowUpRight, "text-orange-600 dark:text-orange-400"],
            ["TRANSFER", "transfer", ArrowLeftRight, "text-blue-700 dark:text-blue-400"],
          ] as const
        ).map(([kind, label, Icon, tone]) => (
          <button
            key={kind}
            type="button"
            disabled={!ready}
            onClick={() => open(kind)}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-4 text-sm font-medium transition hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <Icon size={19} className={tone} aria-hidden="true" />
            {d(label)}
          </button>
        ))}
      </div>
    </section>
  );
}

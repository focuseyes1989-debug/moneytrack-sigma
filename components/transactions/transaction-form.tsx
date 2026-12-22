"use client";
import { ComboBox } from "@/components/ui/combo-box";
import { currencyFlag, currencyOptionLabel } from "@/lib/currency-display";
import Link from "next/link";
import { MobileDisclosure } from "@/components/ui/mobile-disclosure";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm, type Path } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowLeftRight, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { transactionSchema, type TransactionInput } from "@/lib/transactions/validation";
import type { z } from "zod";
import type { TransactionDetail } from "@/lib/transactions/types";
import type { TransactionOptions } from "@/lib/queries/transactions";
import type { Currency } from "@/lib/dashboard/types";
import { saveTransactionAction, deleteTransactionsAction } from "@/app/transactions/actions";
import { prepareQuickEntryAccount } from "@/app/dashboard/actions";
import { TransferRate } from "./transfer-rate";
import { panelClass } from "@/components/dashboard/ui";
import { useTransactionLanguage } from "./messages";
import { FieldErrorText, inputClass, buttonClass } from "./ui";
import { cn } from "@/lib/utils";
import { useTransactionKeyboard } from "./use-transaction-keyboard";
import { TagInput } from "./tag-input";
import { AttachmentInput } from "./attachment-input";
import { DeleteDialog } from "./delete-dialog";
import { PreferenceDatePicker } from "@/components/settings/date-picker";
import { TransactionCategoryPicker } from "@/components/categories/transaction-category-picker";

export function TransactionForm({
  options,
  userId,
  today,
  currency,
  detail,
  initialKind = "EXPENSE",
  saved = false,
}: {
  options: TransactionOptions;
  userId: string;
  today: string;
  currency: Currency;
  detail?: TransactionDetail;
  initialKind?: TransactionInput["kind"];
  saved?: boolean;
}) {
  useTransactionKeyboard();
  const { t, language } = useTransactionLanguage();
  const router = useRouter();
  const params = useSearchParams();
  const [shop, setShop] = useState(
    options.accounts.find((a) => a.id === detail?.accountId)?.shop ?? params.get("shop") ?? "",
  );
  const shops = [...new Set(options.accounts.map((a) => a.shop).filter((v): v is string => !!v))];
  const [uploadBusy, setUploadBusy] = useState(false),
    [message, setMessage] = useState(saved ? "saved" : ""),
    [success, setSuccess] = useState(saved);
  const [confirmDelete, setConfirmDelete] = useState(false),
    [deleteBusy, setDeleteBusy] = useState(false);
  const [createdAccounts, setCreatedAccounts] = useState<
    { id: string; name: string; currency: Currency; shop?: string }[]
  >([]);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const defaultCurrency =
    detail?.currency ??
    options.accounts.find((a) => a.id === params.get("account"))?.currency ??
    (options.accounts.some((a) => a.currency === currency)
      ? currency
      : (options.accounts[0]?.currency ?? currency));
  const defaults: TransactionInput = {
    kind: detail?.kind ?? initialKind,
    requestKey: detail?.requestKey ?? "",
    version: detail?.version,
    amount: detail?.amount ?? "",
    currency: defaultCurrency,
    accountId:
      detail?.accountId ??
      options.accounts.find((a) => a.id === params.get("account"))?.id ??
      options.accounts.find((a) => a.currency === defaultCurrency && (!shop || a.shop === shop))
        ?.id ??
      "",
    toAccountId: detail?.toAccountId ?? "",
    exchangeRate: detail?.exchangeRate ?? "",
    exchangeRateInverse: detail?.exchangeRateInverse ?? false,
    categoryId: detail?.categoryId ?? "",
    date: detail?.localDate ?? today,
    note: detail?.note ?? "",
    tags: detail?.tags ?? [],
    attachmentId: detail?.attachmentId ?? null,
    recurring: detail?.recurring ?? false,
    frequency: detail?.frequency ?? "MONTHLY",
  };
  const {
    register,
    watch,
    setValue,
    setError,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof transactionSchema>, unknown, TransactionInput>({
    resolver: zodResolver(transactionSchema),
    defaultValues: defaults,
  });
  useEffect(() => {
    if (!detail) setValue("requestKey", crypto.randomUUID());
  }, [detail, setValue]);
  const kind = watch("kind"),
    selectedCurrency = watch("currency"),
    accountId = watch("accountId");
  const tags = watch("tags") ?? [],
    attachmentId = watch("attachmentId") ?? null,
    recurring = watch("recurring"),
    note = watch("note") ?? "";
  const allAccounts = [
    ...options.accounts,
    ...createdAccounts.filter((account) => !options.accounts.some((a) => a.id === account.id)),
  ];
  const accounts = allAccounts.filter(
    (account) => account.currency === selectedCurrency && (!shop || account.shop === shop),
  );
  useEffect(() => {
    if (
      kind === "TRANSFER" ||
      (detail &&
        selectedCurrency === detail.currency &&
        (options.accounts.find((a) => a.id === detail.accountId)?.shop ?? "") === shop)
    ) {
      setCreatingAccount(false);
      return;
    }
    const matching = [...options.accounts, ...createdAccounts].filter(
      (a) => a.currency === selectedCurrency && (!shop || a.shop === shop),
    );
    if (matching.length) {
      if (!matching.some((a) => a.id === accountId))
        setValue("accountId", matching[0].id, { shouldValidate: true });
      setCreatingAccount(false);
      return;
    }
    let cancelled = false;
    setCreatingAccount(true);
    setMessage("");
    void prepareQuickEntryAccount(selectedCurrency, shop)
      .then((result) => {
        if (cancelled) return;
        if (result.ok) {
          setCreatedAccounts((rows) => [
            ...rows.filter((a) => a.id !== result.account.id),
            result.account,
          ]);
          setValue("accountId", result.account.id, { shouldValidate: true });
        } else {
          setMessage("failed");
          setSuccess(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMessage("failed");
          setSuccess(false);
        }
      })
      .finally(() => {
        if (!cancelled) setCreatingAccount(false);
      });
    return () => {
      cancelled = true;
    };
  }, [
    detail,
    kind,
    selectedCurrency,
    accountId,
    options.accounts,
    createdAccounts,
    setValue,
    shop,
  ]);
  const targets = allAccounts.filter((account) => account.id !== accountId);
  const target = targets.find((account) => account.id === watch("toAccountId"));
  const disabled = isSubmitting || uploadBusy || deleteBusy || creatingAccount;
  const errorProps = (field: Path<TransactionInput>) => ({
    "aria-invalid": !!errors[field as keyof typeof errors],
    "aria-describedby": `${field}-error`,
  });
  const switchType = (value: TransactionInput["kind"]) => {
    setValue("kind", value);
    setValue("categoryId", "");
    setMessage("");
    if (value === "TRANSFER") setValue("toAccountId", targets[0]?.id ?? "");
  };
  return (
    <div data-transaction-form className="mx-auto max-w-3xl pb-40 xl:pb-0">
      <Link
        href="/transactions"
        className="mb-6 inline-flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400"
      >
        <ArrowLeft size={16} />
        {t("back")}
      </Link>
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold leading-loose">{t(detail ? "edit" : "new")}</h1>
        {detail && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => setConfirmDelete(true)}
            className="rounded-xl border border-red-300 px-4 py-2.5 text-sm text-red-700 dark:border-red-800 dark:text-red-400"
          >
            {t("delete")}
          </button>
        )}
      </div>
      <form
        className={`${panelClass} p-5 sm:p-8`}
        noValidate
        onSubmit={(event) => {
          if (creatingAccount) {
            event.preventDefault();
            return;
          }
          const another =
            (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "another";
          void handleSubmit(async (data) => {
            setMessage("");
            setSuccess(false);
            const result = await saveTransactionAction(data, detail?.id).catch(() => ({
              ok: false as const,
              code: "failed",
              fields: undefined,
            }));
            if (!result.ok) {
              setMessage(result.code);
              for (const [field, messages] of Object.entries(result.fields ?? {}))
                if (messages?.[0])
                  setError(field as Path<TransactionInput>, { message: messages[0] });
              if (result.code === "categoryRequired")
                setError("categoryId", { message: result.code });
              if (result.code === "invalidAccount") setError("accountId", { message: result.code });
              if (result.code === "differentAccounts")
                setError("toAccountId", { message: result.code });
              return;
            }
            if (another) {
              if (detail) {
                router.push(`/transactions/new?type=${data.kind}`);
                router.refresh();
              } else {
                reset({
                  ...data,
                  amount: "",
                  note: "",
                  tags: [],
                  attachmentId: null,
                  date: today,
                  recurring: false,
                  requestKey: crypto.randomUUID(),
                  version: undefined,
                });
                setMessage("saved");
                setSuccess(true);
                router.refresh();
              }
            } else {
              router.push(`/transactions/${result.id}?saved=1`);
              router.refresh();
            }
          })(event);
        }}
      >
        <fieldset disabled={disabled} className="space-y-6">
          <div
            role="group"
            aria-label={t("type")}
            className="grid grid-cols-1 gap-2 rounded-xl bg-slate-100 p-1.5 dark:bg-slate-950 sm:grid-cols-3"
          >
            {(
              [
                ["INCOME", "income", ArrowDownLeft],
                ["EXPENSE", "expense", ArrowUpRight],
                ["TRANSFER", "transfer", ArrowLeftRight],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                aria-pressed={kind === value}
                onClick={() => switchType(value)}
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-3 text-sm font-medium ${kind === value ? "bg-white text-emerald-800 shadow-sm dark:bg-slate-800 dark:text-emerald-300" : "text-slate-500 dark:text-slate-400"}`}
              >
                <Icon size={17} />
                {t(label)}
              </button>
            ))}
          </div>
          <input type="hidden" {...register("kind")} />
          <input type="hidden" {...register("requestKey")} />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="amount" className="text-sm font-medium">
                {t("amount")}
              </label>
              <input
                id="amount"
                inputMode="decimal"
                placeholder="0.00"
                autoComplete="off"
                className={inputClass}
                {...register("amount")}
                {...errorProps("amount")}
              />
              <FieldErrorText error={errors.amount} id="amount-error" />
            </div>
            <div>
              <label htmlFor="currency" className="text-sm font-medium">
                {t("currency")}
              </label>
              <ComboBox
                id="currency"
                className={inputClass}
                {...register("currency", {
                  onChange: (event) => {
                    const sameCurrency = allAccounts.filter(
                      (a) => a.currency === event.target.value,
                    );
                    setValue("accountId", sameCurrency[0]?.id ?? "");
                    setValue(
                      "toAccountId",
                      sameCurrency[1]?.id ??
                        allAccounts.find((a) => a.id !== sameCurrency[0]?.id)?.id ??
                        "",
                    );
                    setValue("exchangeRate", "");
                  },
                })}
              >
                {["MMK", "USD", "THB"].map((code) => (
                  <option key={code} value={code} aria-label={code}>
                    {currencyOptionLabel(code)}
                  </option>
                ))}
              </ComboBox>
            </div>
          </div>
          {kind === "TRANSFER" && (
            <p className="rounded-xl bg-blue-50 p-3 text-xs leading-loose text-blue-800 dark:bg-blue-950 dark:text-blue-200">
              {t("transferHint")}
            </p>
          )}
          <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2">
            <div>
              {shops.length > 0 && (
                <label className="mb-3 block text-sm font-medium">
                  {language === "my" ? "ဆိုင်" : "Shop"}
                  <ComboBox
                    aria-label={language === "my" ? "ဆိုင်" : "Shop"}
                    value={shop}
                    className={inputClass}
                    onChange={(e) => {
                      setShop(e.target.value);
                      setValue(
                        "accountId",
                        allAccounts.find(
                          (a) =>
                            a.currency === selectedCurrency &&
                            (!e.target.value || a.shop === e.target.value),
                        )?.id ?? "",
                      );
                    }}
                  >
                    <option value="">{language === "my" ? "ဆိုင်အားလုံး" : "All shops"}</option>
                    {shops.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </ComboBox>
                </label>
              )}
              <label htmlFor="accountId" className="block text-sm font-medium">
                {t("account")}
              </label>
              <ComboBox
                id="accountId"
                value={accountId}
                className={inputClass}
                {...register("accountId", {
                  onChange: (event) => {
                    setValue("exchangeRate", "");
                    setValue(
                      "toAccountId",
                      allAccounts.find((a) => a.id !== event.target.value)?.id ?? "",
                    );
                  },
                })}
                {...errorProps("accountId")}
              >
                <option value="">{t(creatingAccount ? "creatingAccount" : "account")}</option>
                {detail && !accounts.some((a) => a.id === detail.accountId) && (
                  <option value={detail.accountId} disabled>
                    {t("archived")}
                  </option>
                )}
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name} · {currencyOptionLabel(account.currency)}
                  </option>
                ))}
              </ComboBox>
              <FieldErrorText error={errors.accountId} id="accountId-error" />
              {!accounts.length && !creatingAccount && (
                <p className="mt-2 text-xs leading-loose text-amber-700 dark:text-amber-400">
                  {t("noAccounts")}{" "}
                  <Link href="/settings/accounts" className="font-medium underline">
                    {language === "my" ? "ငွေစာရင်း ထည့်ရန်" : "Add account"} (
                    {currencyFlag(selectedCurrency)})
                  </Link>
                </p>
              )}
            </div>
            {kind === "TRANSFER" ? (
              <div>
                <label htmlFor="toAccountId" className="block text-sm font-medium">
                  {t("toAccount")}
                </label>
                <ComboBox
                  id="toAccountId"
                  value={watch("toAccountId") ?? ""}
                  className={inputClass}
                  {...register("toAccountId", { onChange: () => setValue("exchangeRate", "") })}
                  {...errorProps("toAccountId")}
                >
                  <option value="">{t("toAccount")}</option>
                  {targets.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.name} · {currencyOptionLabel(account.currency)}
                    </option>
                  ))}
                </ComboBox>
                <FieldErrorText error={errors.toAccountId} id="toAccountId-error" />
              </div>
            ) : (
              <div>
                <TransactionCategoryPicker
                  categories={options.categories}
                  kind={kind}
                  value={watch("categoryId") ?? ""}
                  onChange={(value) =>
                    setValue("categoryId", value, { shouldValidate: true, shouldDirty: true })
                  }
                  className={inputClass}
                  disabled={disabled}
                  invalid={!!errors.categoryId}
                  describedBy="categoryId-error"
                />
                <FieldErrorText error={errors.categoryId} id="categoryId-error" />
                {!options.categories.some((c) => c.type === kind) && (
                  <p className="mt-2 text-xs text-amber-700">{t("noCategories")}</p>
                )}
              </div>
            )}
          </div>
          {kind === "TRANSFER" && (
            <TransferRate
              from={selectedCurrency}
              to={target?.currency}
              amount={watch("amount")}
              rate={watch("exchangeRate") ?? ""}
              inverse={watch("exchangeRateInverse")}
              onChange={(value, inverse) => {
                setValue("exchangeRateInverse", inverse);
                setValue("exchangeRate", value, { shouldValidate: true });
              }}
              className={inputClass}
            />
          )}
          <div>
            <label htmlFor="date" className="text-sm font-medium">
              {t("date")}
            </label>
            <PreferenceDatePicker
              id="date"
              value={watch("date")}
              onChange={(v) => setValue("date", v, { shouldValidate: true })}
              max={today}
              className={inputClass}
              disabled={disabled}
              invalid={!!errors.date}
              errorId="date-error"
            />
            <FieldErrorText error={errors.date} id="date-error" />
          </div>
          <div>
            <label htmlFor="note" className="text-sm font-medium">
              {t("note")}
            </label>
            <textarea
              id="note"
              rows={3}
              maxLength={500}
              className={inputClass}
              {...register("note")}
              {...errorProps("note")}
            />
            <div className="mt-1 text-right text-xs text-slate-500">{note.length}/500</div>
            <FieldErrorText error={errors.note} id="note-error" />
          </div>
          <MobileDisclosure
            title={
              language === "my"
                ? "Tags နှင့် ပူးတွဲဖိုင် (ရွေးချယ်နိုင်သည်)"
                : "Tags & attachment (optional)"
            }
            defaultOpen={
              !!detail?.tags.length || !!detail?.attachmentId || !!errors.tags || uploadBusy
            }
            className="rounded-xl border border-slate-200 px-3 dark:border-slate-700"
          >
            <div className="space-y-4 pb-4">
              <TagInput
                value={tags}
                options={options.tags}
                onChange={(value) => setValue("tags", value, { shouldValidate: true })}
              />
              <FieldErrorText error={errors.tags as typeof errors.amount} id="tags-error" />
              <AttachmentInput
                userId={userId}
                value={attachmentId}
                onChange={(id) => setValue("attachmentId", id)}
                onBusy={setUploadBusy}
              />
            </div>
          </MobileDisclosure>
          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
            <label className="flex items-center gap-3 text-sm font-medium">
              <input
                type="checkbox"
                {...register("recurring")}
                className="h-4 w-4 accent-emerald-700"
              />
              {t("recurring")}
            </label>
            {recurring && (
              <>
                <p className="mt-3 text-xs leading-loose text-slate-500 dark:text-slate-400">
                  {t("repeatHint")}
                </p>
                <label htmlFor="frequency" className="mt-4 block text-sm">
                  {t("frequency")}
                  <ComboBox id="frequency" className={inputClass} {...register("frequency")}>
                    {(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"] as const).map((frequency) => (
                      <option key={frequency} value={frequency}>
                        {t(frequency)}
                      </option>
                    ))}
                  </ComboBox>
                </label>
              </>
            )}
          </div>
          {message && (
            <p
              role={success ? "status" : "alert"}
              className={`rounded-xl p-3 text-sm leading-loose ${success ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}
            >
              {t(message)}
              {message === "conflict" && (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="ml-3 underline"
                >
                  {t("reload")}
                </button>
              )}
              {message === "unauthorized" && (
                <Link href="/login" className="ml-3 underline">
                  {t("signIn")}
                </Link>
              )}
            </p>
          )}
          <div
            data-transaction-actions
            className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-[1fr_1.5fr_1fr] gap-2 border-t border-slate-200 bg-white px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-4px_18px_rgba(0,0,0,0.06)] dark:border-slate-800 dark:bg-slate-900 xl:static xl:z-auto xl:flex xl:gap-3 xl:bg-transparent xl:px-0 xl:pb-0 xl:pt-5 xl:shadow-none xl:dark:bg-transparent"
          >
            <button
              type="submit"
              value="save"
              disabled={disabled}
              className="min-h-11 min-w-0 rounded-xl bg-emerald-800 px-2 py-2 text-sm font-semibold leading-relaxed text-white disabled:opacity-50 sm:px-6 sm:py-3 sm:text-base"
            >
              {t(isSubmitting ? "saving" : "save")}
            </button>
            <button
              type="submit"
              value="another"
              disabled={disabled}
              className={cn(
                buttonClass,
                "min-h-11 min-w-0 px-2 py-2 leading-relaxed sm:px-4 sm:py-2.5",
              )}
            >
              {t("saveAnother")}
            </button>
            <Link
              href="/transactions"
              className={cn(
                buttonClass,
                "flex min-h-11 min-w-0 items-center justify-center px-2 py-2 text-center leading-relaxed sm:px-4 sm:py-2.5",
              )}
            >
              {t("cancel")}
            </Link>
          </div>
        </fieldset>
      </form>
      {confirmDelete && detail && (
        <DeleteDialog
          busy={deleteBusy}
          onClose={() => setConfirmDelete(false)}
          onConfirm={async () => {
            setDeleteBusy(true);
            const result = await deleteTransactionsAction([detail.id]).catch(() => ({
              ok: false as const,
              code: "failed",
            }));
            if (result.ok) {
              router.push("/transactions");
              router.refresh();
            } else {
              setMessage(result.code);
              setConfirmDelete(false);
            }
            setDeleteBusy(false);
          }}
        />
      )}
    </div>
  );
}

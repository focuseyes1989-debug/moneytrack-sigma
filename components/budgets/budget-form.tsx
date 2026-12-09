"use client";
import { ComboBox } from "@/components/ui/combo-box";
import { currencyOptionLabel } from "@/lib/currency-display";
import { useEffect, useRef, useState } from "react";
import { useForm, type Path } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import { budgetSchema, type BudgetInput } from "@/lib/budgets/validation";
import type { z } from "zod";
import type { BudgetStatus } from "@/lib/budgets/types";
import type { Currency } from "@/lib/dashboard/types";
import { periodDates } from "@/lib/budget";
import { useBudgetLanguage } from "./messages";
import { budgetRequest } from "./api";
export type BudgetCategoryOption = { id: string; name: string; nameMy: string };
const field =
  "mt-2 w-full rounded-xl border border-slate-300 bg-transparent px-3 py-3 text-sm outline-none focus:ring-2 focus:ring-emerald-600 disabled:opacity-50 dark:border-slate-700";
export function BudgetForm({
  budget,
  categories,
  today,
  currency,
  onClose,
  onSaved,
}: {
  budget?: BudgetStatus;
  categories: BudgetCategoryOption[];
  today: string;
  currency: Currency;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t, language } = useBudgetLanguage();
  const ref = useRef<HTMLDialogElement>(null);
  const [code, setCode] = useState("");
  const {
    register,
    watch,
    setValue,
    setError,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof budgetSchema>, unknown, BudgetInput>({
    resolver: zodResolver(budgetSchema),
    defaultValues: {
      categoryId: budget?.categoryId ?? null,
      amount: budget?.amount ?? "",
      currency: budget?.currency ?? currency,
      period: budget?.period ?? "MONTHLY",
      startDate: budget?.startDate ?? today,
      repeat: budget?.repeat ?? true,
      rollover: budget?.rollover ?? false,
      emailAlerts: budget?.emailAlerts ?? true,
      version: budget?.version,
    },
  });
  const categoryId = watch("categoryId"),
    period = watch("period"),
    start = watch("startDate"),
    repeat = watch("repeat"),
    selectedCurrency = watch("currency");
  let range: { startDate: string; endDate: string } | null = null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(start) && !isNaN(new Date(start).getTime())) {
    try {
      range = periodDates(start, period);
    } catch {}
  }
  useEffect(() => {
    const node = ref.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  const error = (key: keyof BudgetInput) =>
    errors[key]?.message ? (
      <p className="mt-2 text-xs leading-loose text-red-600 dark:text-red-400" id={`${key}-error`}>
        {t(errors[key]?.message ?? "invalidInput")}
      </p>
    ) : null;
  return (
    <dialog
      ref={ref}
      onClose={() => {
        if (!ref.current?.open) onClose();
      }}
      onCancel={(event) => {
        if (isSubmitting) event.preventDefault();
      }}
      aria-labelledby="budget-form-title"
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-950/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:p-8"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="budget-form-title" className="text-xl font-semibold leading-loose">
          {t(budget ? "edit" : "add")}
        </h2>
        <button
          type="button"
          disabled={isSubmitting}
          aria-label={t("close")}
          onClick={() => ref.current?.close()}
          className="rounded-lg p-2"
        >
          <X size={18} />
        </button>
      </div>
      <form
        className="mt-5"
        noValidate
        onSubmit={handleSubmit(async (data) => {
          setCode("");
          const result = await budgetRequest(
            budget ? `/${budget.id}` : "",
            budget ? "PATCH" : "POST",
            data,
          );
          if (result.ok) onSaved();
          else {
            setCode(result.code);
            for (const [key, messages] of Object.entries(result.fields ?? {}))
              if (messages?.[0]) setError(key as Path<BudgetInput>, { message: messages[0] });
          }
        })}
      >
        <fieldset disabled={isSubmitting} className="space-y-5">
          <div>
            <label htmlFor="budget-category" className="text-sm font-medium">
              {t("scope")}
            </label>
            <ComboBox
              id="budget-category"
              disabled={!!budget}
              value={categoryId ?? ""}
              onChange={(event) => {
                setValue("categoryId", event.target.value || null);
                if (!event.target.value) setValue("period", "MONTHLY");
              }}
              className={field}
            >
              <option value="">{t("overall")}</option>
              {budget?.categoryId && !categories.some((c) => c.id === budget.categoryId) && (
                <option value={budget.categoryId}>
                  {language === "my" ? budget.nameMy : budget.name}
                </option>
              )}
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {language === "my" ? c.nameMy : c.name}
                </option>
              ))}
            </ComboBox>
            {error("categoryId")}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="budget-amount" className="text-sm font-medium">
                {t("amount")}
              </label>
              <input
                autoFocus
                id="budget-amount"
                inputMode="decimal"
                placeholder="0.00"
                {...register("amount")}
                aria-invalid={!!errors.amount}
                aria-describedby="amount-error"
                className={field}
              />
              {error("amount")}
            </div>
            <div>
              <label htmlFor="budget-currency" className="text-sm font-medium">
                {t("currency")}
              </label>
              <ComboBox
                id="budget-currency"
                disabled={!!budget}
                value={selectedCurrency}
                onChange={(event) => setValue("currency", event.target.value as Currency)}
                className={field}
              >
                {["MMK", "USD", "THB"].map((value) => (
                  <option key={value} value={value} aria-label={value}>
                    {currencyOptionLabel(value)}
                  </option>
                ))}
              </ComboBox>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="budget-period" className="text-sm font-medium">
                {t("period")}
              </label>
              <ComboBox
                id="budget-period"
                disabled={!!budget || !categoryId}
                value={period}
                onChange={(event) =>
                  setValue("period", event.target.value as BudgetInput["period"])
                }
                className={field}
              >
                {(["WEEKLY", "MONTHLY", "YEARLY"] as const).map((value) => (
                  <option key={value} value={value}>
                    {t(value)}
                  </option>
                ))}
              </ComboBox>
              {error("period")}
            </div>
            <div>
              <label htmlFor="budget-start" className="text-sm font-medium">
                {t("date")}
              </label>
              <input
                id="budget-start"
                type="date"
                readOnly={!!budget}
                {...register("startDate")}
                className={field}
                aria-invalid={!!errors.startDate}
                aria-describedby="startDate-error"
              />
              {error("startDate")}
            </div>
          </div>
          {range && (
            <p className="rounded-xl bg-slate-50 p-3 text-xs leading-loose text-slate-500 dark:bg-slate-950 dark:text-slate-400">
              {t("range")}: {range.startDate} → {range.endDate}
            </p>
          )}
          {budget && (
            <p className="text-xs leading-loose text-slate-500 dark:text-slate-400">
              {t("fixedScope")}
            </p>
          )}
          <label className="flex items-start gap-3 text-sm leading-loose">
            <input
              type="checkbox"
              {...register("repeat", {
                onChange: (event) => {
                  if (!event.target.checked) setValue("rollover", false);
                },
              })}
              className="mt-1.5 h-4 w-4 accent-emerald-700"
            />
            {t("repeat")}
          </label>
          <div>
            <label className="flex items-start gap-3 text-sm leading-loose">
              <input
                type="checkbox"
                disabled={!repeat}
                {...register("rollover")}
                className="mt-1.5 h-4 w-4 accent-emerald-700"
              />
              {t("rollover")}
            </label>
            <p className="mt-2 text-xs leading-loose text-slate-500 dark:text-slate-400">
              {t("rolloverHint")}
            </p>
            {error("rollover")}
          </div>
          <div>
            <label className="flex items-start gap-3 text-sm leading-loose">
              <input
                type="checkbox"
                {...register("emailAlerts")}
                className="mt-1.5 h-4 w-4 accent-emerald-700"
              />
              {t("emailAlerts")}
            </label>
            <p className="mt-2 text-xs leading-loose text-slate-500 dark:text-slate-400">
              {t("emailHint")}
            </p>
          </div>
          {code && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 p-3 text-sm leading-loose text-red-800 dark:bg-red-950 dark:text-red-200"
            >
              {t(code)}
            </p>
          )}
          <div className="flex gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className="flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm dark:border-slate-700"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              className="flex-1 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              {t(isSubmitting ? "saving" : "save")}
            </button>
          </div>
        </fieldset>
      </form>
    </dialog>
  );
}

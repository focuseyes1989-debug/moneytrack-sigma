"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useLanguage } from "@/components/auth/language";
import { ComboBox } from "@/components/ui/combo-box";
import { currencyOptionLabel } from "@/lib/currency-display";
import { debtSchema } from "@/lib/debts/validation";
import type { DebtRow } from "@/lib/debts/service";
import { DebtDialog } from "./debt-dialog";
const input =
  "mt-1.5 min-h-11 w-full rounded-xl border border-input bg-card px-3 py-2 text-base text-foreground";
const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-input px-3 py-2 text-sm font-medium disabled:opacity-50";
export function DebtForm({
  row,
  initialType,
  initialCurrency = "MMK",
  today,
  close,
  save,
  busy,
  error,
}: {
  row?: DebtRow;
  initialType?: "PAYABLE" | "RECEIVABLE";
  initialCurrency?: "MMK" | "THB" | "USD";
  today: string;
  close: () => void;
  save: (data: unknown) => Promise<boolean>;
  busy: boolean;
  error: string;
}) {
  const { language } = useLanguage();
  const t = (en: string, mm: string) => (language === "my" ? mm : en);
  const [key] = useState(() => crypto.randomUUID());
  const [fields, setFields] = useState<Record<string, string[] | undefined>>({});
  const defaults = {
    person: row?.person ?? "",
    type: row?.type ?? initialType ?? "PAYABLE",
    currency: row?.currency ?? initialCurrency,
    amount: row?.amount ?? "",
    date: row?.date ?? today,
    dueDate: row?.dueDate ?? "",
    note: row?.note ?? "",
  };
  const label = (name: string, title: string, child: ReactNode) => (
    <label className="block text-sm">
      {title}
      {child}
      {fields[name] && (
        <span className="mt-1 block text-xs text-rose-700">
          {t("Check this value.", "ဤအချက်ကို ပြန်စစ်ပါ။")}
        </span>
      )}
    </label>
  );
  return (
    <DebtDialog
      title={
        row
          ? t("Edit debt", "အကြွေးပြင်ရန်")
          : initialType === "PAYABLE"
            ? t("New payable debt", "ပေးရန်အကြွေးအသစ်")
            : initialType === "RECEIVABLE"
              ? t("New receivable debt", "ရရန်အကြွေးအသစ်")
              : t("New debt", "အကြွေးအသစ်")
      }
      close={close}
      busy={busy}
    >
      <form
        className="flex min-h-0 flex-1 flex-col overflow-hidden"
        onSubmit={async (e) => {
          e.preventDefault();
          const data = {
            ...Object.fromEntries(new FormData(e.currentTarget)),
            type: row?.type ?? new FormData(e.currentTarget).get("type"),
            currency: row?.currency ?? new FormData(e.currentTarget).get("currency"),
            requestKey: row?.requestKey ?? key,
            version: row?.version,
          };
          const result = debtSchema.safeParse(data);
          if (!result.success) {
            setFields(result.error.flatten().fieldErrors);
            return;
          }
          setFields({});
          await save(result.data);
        }}
      >
        <div data-entry-scroll className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t(
              "Record an existing debt. Adding or editing it does not move money; payments and collections do.",
              "ရှိပြီးသား အကြွေးကို မှတ်ရန်ဖြစ်သည်။ အကြွေးထည့်/ပြင်ချိန် ငွေမပြောင်းပါ။ ပေးဆပ်/ပြန်ရငွေ မှတ်ချိန်မှ Account လက်ကျန်ပြောင်းမည်။",
            )}
          </p>
          {!row && (
            <Link
              href="/debts?view=accounts&new=1"
              onClick={close}
              className="block rounded-xl border border-emerald-200 p-3 text-sm text-emerald-800 dark:border-emerald-800 dark:text-emerald-300"
            >
              {t(
                "Lending between your accounts? Add an account loan →",
                "ကိုယ့် Account အချင်းချင်း ချေးရန် →",
              )}
            </Link>
          )}
          <fieldset disabled={busy} className="space-y-4">
            {label(
              "person",
              t("Person / business", "လူ / လုပ်ငန်းအမည်"),
              <input
                name="person"
                defaultValue={defaults.person}
                maxLength={100}
                required
                className={input}
              />,
            )}
            <div className="grid grid-cols-2 gap-3">
              {label(
                "type",
                t("Type", "အမျိုးအစား"),
                <ComboBox
                  name="type"
                  aria-label="Debt type"
                  defaultValue={defaults.type}
                  disabled={!!row}
                  className={input}
                >
                  <option value="PAYABLE">{t("To pay", "ပေးရန်")}</option>
                  <option value="RECEIVABLE">{t("To receive", "ရရန်")}</option>
                </ComboBox>,
              )}
              {label(
                "currency",
                t("Currency", "ငွေကြေး"),
                <ComboBox
                  name="currency"
                  aria-label="Currency"
                  defaultValue={defaults.currency}
                  disabled={!!row}
                  className={input}
                >
                  {(["MMK", "THB", "USD"] as const).map((c) => (
                    <option key={c} value={c}>
                      {currencyOptionLabel(c)}
                    </option>
                  ))}
                </ComboBox>,
              )}
            </div>
            {label(
              "amount",
              t("Original amount", "မူရင်းအကြွေးပမာဏ"),
              <input
                name="amount"
                inputMode="decimal"
                defaultValue={defaults.amount}
                required
                className={input}
              />,
            )}
            <div className="grid grid-cols-2 gap-3">
              {label(
                "date",
                t("Debt date", "အကြွေးစရက်"),
                <input
                  type="date"
                  name="date"
                  defaultValue={defaults.date}
                  max={today}
                  required
                  className={input}
                />,
              )}
              {label(
                "dueDate",
                t("Due date (optional)", "သတ်မှတ်ရက် (မဖြစ်မနေမဟုတ်)"),
                <input
                  type="date"
                  name="dueDate"
                  defaultValue={defaults.dueDate}
                  className={input}
                />,
              )}
            </div>
            {label(
              "note",
              t("Note", "မှတ်ချက်"),
              <textarea
                name="note"
                defaultValue={defaults.note}
                maxLength={500}
                rows={2}
                className={input}
              />,
            )}
          </fieldset>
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
          <button type="submit" disabled={busy} className={`${button} bg-emerald-800 text-white`}>
            {busy ? t("Saving…", "သိမ်းနေသည်…") : t("Save debt", "အကြွေးသိမ်းမည်")}
          </button>
        </div>
      </form>
    </DebtDialog>
  );
}

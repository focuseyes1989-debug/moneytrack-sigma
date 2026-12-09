"use client";
import { ComboBox } from "@/components/ui/combo-box";
import { formatCurrencyMoney as formatMoney, currencyOptionLabel } from "@/lib/currency-display";
import { useState, useRef, useEffect, useId } from "react";
import { X } from "lucide-react";
import { AccountTypeIcon } from "@/components/accounts/account-type-icon";
import { formatInTimeZone } from "date-fns-tz";
import { accountSchema } from "@/lib/settings/validation";
import { transactionSchema } from "@/lib/transactions/validation";
import { useLanguage } from "@/components/auth/language";

import { useDisplayPreferences } from "./display-preferences";
import {
  settingsApi,
  useSettingsMutation,
  useSettingsResource,
  ResourceState,
  SettingsForm,
  SettingsField,
  ConfirmDialog,
  settingsPanel,
  settingsInput,
  settingsButton,
  useSettingsText,
} from "./ui";
type AccountRow = {
  id: string;
  name: string;
  type: "CASH" | "BANK" | "CARD" | "WALLET";
  currency: "MMK" | "USD" | "THB";
  balance: string;
  version: number;
  isDefault: boolean;
};
export function AccountsTab() {
  const resource = useSettingsResource<AccountRow[]>("/api/settings/accounts");
  return resource.data ? (
    <AccountsManager accounts={resource.data} reload={resource.reload} />
  ) : (
    <ResourceState error={resource.error} retry={resource.reload} />
  );
}
function AccountsManager({ accounts, reload }: { accounts: AccountRow[]; reload: () => void }) {
  const t = useSettingsText(),
    { language } = useLanguage(),
    mutation = useSettingsMutation();
  const [editing, setEditing] = useState<AccountRow | null | undefined>(undefined),
    [deleting, setDeleting] = useState<AccountRow | null>(null),
    [transfer, setTransfer] = useState(false);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{t("Accounts", "ငွေစာရင်းအကောင့်များ")}</h2>
        <div className="flex flex-wrap gap-2">
          <button className={settingsButton} onClick={() => setEditing(null)}>
            {t("Add account", "ငွေစာရင်း ထည့်ရန်")}
          </button>
          <button
            disabled={accounts.length < 2}
            className={settingsButton}
            onClick={() => setTransfer(!transfer)}
          >
            {t("Transfer", "ငွေလွှဲရန်")}
          </button>
        </div>
      </div>
      {editing !== undefined && (
        <AccountForm
          key={editing?.id ?? "new"}
          account={editing}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            reload();
          }}
        />
      )}
      {transfer && <TransferForm accounts={accounts} onSaved={reload} />}
      {!accounts.length && (
        <p className={settingsPanel}>
          {t(
            "Add your first cash, bank or card account.",
            "သင့်ငွေသား၊ ဘဏ် သို့မဟုတ် ကတ်အကောင့်ကို ထည့်ပါ။",
          )}
        </p>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        {accounts.map((a) => (
          <article key={a.id} className={settingsPanel}>
            <div className="flex justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <span className="rounded-xl bg-emerald-50 p-2 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  <AccountTypeIcon type={a.type} />
                </span>
                <h3 className="min-w-0 break-words font-semibold">
                  {a.name}
                  {a.isDefault && (
                    <span className="ml-2 rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-900">
                      {t("Default", "မူလ")}
                    </span>
                  )}
                </h3>
              </div>
              <span className="text-xs text-slate-500">{a.type}</span>
            </div>
            <p className="my-4 text-xl font-semibold">
              {formatMoney(a.balance, a.currency, language)}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                disabled={mutation.busy}
                className={settingsButton}
                onClick={() => setEditing(a)}
              >
                {t("Edit", "ပြင်ရန်")}
              </button>
              {!a.isDefault && (
                <button
                  disabled={mutation.busy}
                  className={settingsButton}
                  onClick={() =>
                    mutation.run(async () => {
                      await settingsApi(`/api/settings/accounts/${a.id}`, "POST", {
                        action: "default",
                        version: a.version,
                      });
                      reload();
                    })
                  }
                >
                  {t("Set default", "မူလအဖြစ် သတ်မှတ်ရန်")}
                </button>
              )}
              <button
                disabled={mutation.busy}
                className={`${settingsButton} text-red-600`}
                onClick={() => setDeleting(a)}
              >
                {t("Delete", "ဖျက်ရန်")}
              </button>
            </div>
          </article>
        ))}
      </div>
      {deleting && (
        <ConfirmDialog
          title={t("Delete this account?", "ဤငွေစာရင်းအကောင့်ကို ဖျက်မည်လား?")}
          busy={mutation.busy}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            if (
              await mutation.run(async () => {
                await settingsApi(`/api/settings/accounts/${deleting.id}`, "POST", {
                  action: "delete",
                  version: deleting.version,
                });
                reload();
              })
            )
              setDeleting(null);
          }}
        >
          <p>{deleting.name}</p>
          <p className="text-sm text-slate-500">
            {t(
              "Balance must be zero. Accounts with historical transactions or rules are archived and their rules are paused.",
              "လက်ကျန် သုည ဖြစ်ရပါမည်။ ငွေစာရင်းမှတ်တမ်း သို့မဟုတ် အစီအစဉ်များရှိပါက archive လုပ်ပြီး အစီအစဉ်များကို ရပ်ထားပါမည်။",
            )}
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}
function AccountForm({
  account,
  onClose,
  onSaved,
}: {
  account: AccountRow | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useSettingsText(),
    mutation = useSettingsMutation();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  const [v, setV] = useState({
    name: account?.name ?? "",
    type: account?.type ?? "CASH",
    currency: account?.currency ?? "MMK",
    openingBalance: "0",
    version: account?.version,
  });
  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={() => {
        if (!dialog.current?.open) onClose();
      }}
      onCancel={(event) => {
        if (mutation.busy) event.preventDefault();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-2xl backdrop:bg-black/40 sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 id={titleId} className="text-lg font-semibold">
          {account ? t("Edit account", "ငွေစာရင်း ပြင်ရန်") : t("New account", "ငွေစာရင်းအသစ်")}
        </h3>
        <button
          type="button"
          disabled={mutation.busy}
          onClick={onClose}
          aria-label={t("Close", "ပိတ်ရန်")}
          className="flex size-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <SettingsForm
        onCancel={onClose}
        schema={accountSchema}
        value={v}
        busy={mutation.busy}
        onSave={(value) =>
          mutation.run(async () => {
            await settingsApi(
              account ? `/api/settings/accounts/${account.id}` : "/api/settings/accounts",
              account ? "PATCH" : "POST",
              value,
            );
            onSaved();
          })
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <SettingsField label={t("Name", "အမည်")}>
            <input
              value={v.name}
              maxLength={100}
              onChange={(e) => setV({ ...v, name: e.target.value })}
              className={settingsInput}
            />
          </SettingsField>
          <SettingsField label={t("Type", "အမျိုးအစား")}>
            <div className="relative">
              <AccountTypeIcon
                type={v.type}
                className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-emerald-700 dark:text-emerald-300"
              />
              <ComboBox
                aria-label={t("Type", "အမျိုးအစား")}
                value={v.type}
                onChange={(e) => setV({ ...v, type: e.target.value as typeof v.type })}
                className={`${settingsInput} pl-10`}
              >
                {(["CASH", "BANK", "CARD", "WALLET"] as const).map((type) => (
                  <option key={type} value={type}>
                    {
                      {
                        CASH: t("Cash", "ငွေသား"),
                        BANK: t("Bank", "ဘဏ်"),
                        CARD: t("Card", "ကတ်"),
                        WALLET: t("Wallet", "ပိုက်ဆံအိတ်"),
                      }[type]
                    }
                  </option>
                ))}
              </ComboBox>
            </div>
          </SettingsField>
          <SettingsField
            label={t("Currency (fixed after creation)", "ငွေကြေး (ဖန်တီးပြီး ပြောင်းမရပါ)")}
          >
            <ComboBox
              disabled={!!account}
              value={v.currency}
              onChange={(e) => setV({ ...v, currency: e.target.value as typeof v.currency })}
              className={settingsInput}
            >
              {["MMK", "USD", "THB"].map((c) => (
                <option key={c} value={c} aria-label={c}>
                  {currencyOptionLabel(c)}
                </option>
              ))}
            </ComboBox>
          </SettingsField>
          {!account && (
            <SettingsField
              label={t(
                "Opening balance (not counted as income)",
                "အစလက်ကျန် (ဝင်ငွေအဖြစ် မတွက်ပါ)",
              )}
            >
              <input
                inputMode="decimal"
                value={v.openingBalance}
                onChange={(e) => setV({ ...v, openingBalance: e.target.value })}
                className={settingsInput}
              />
            </SettingsField>
          )}
        </div>
      </SettingsForm>
    </dialog>
  );
}
function TransferForm({ accounts, onSaved }: { accounts: AccountRow[]; onSaved: () => void }) {
  const t = useSettingsText(),
    mutation = useSettingsMutation(),
    display = useDisplayPreferences();
  const [v, setV] = useState({
    kind: "TRANSFER" as const,
    requestKey: crypto.randomUUID(),
    amount: "",
    currency: accounts[0]?.currency ?? "MMK",
    accountId: accounts[0]?.id ?? "",
    toAccountId: "",
    date: formatInTimeZone(new Date(), display.timeZone, "yyyy-MM-dd"),
    note: "",
  });
  return (
    <section className={settingsPanel}>
      <h3 className="mb-4 font-semibold">
        {t("Transfer between accounts", "ငွေစာရင်းအကောင့်များအကြား လွှဲရန်")}
      </h3>
      <SettingsForm
        schema={transactionSchema}
        value={v}
        busy={mutation.busy}
        onSave={(value) =>
          mutation.run(async () => {
            await settingsApi("/api/settings/accounts/transfer", "POST", value);
            setV({ ...v, amount: "", requestKey: crypto.randomUUID() });
            onSaved();
          })
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <SettingsField label={t("From account", "မူလအကောင့်")}>
            <ComboBox
              className={settingsInput}
              value={v.accountId}
              onChange={(e) => {
                const a = accounts.find((a) => a.id === e.target.value)!;
                setV({
                  ...v,
                  accountId: a.id,
                  currency: a.currency,
                  toAccountId: "",
                });
              }}
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} · {currencyOptionLabel(a.currency)}
                </option>
              ))}
            </ComboBox>
          </SettingsField>
          <SettingsField label={t("To account (same currency)", "လက်ခံအကောင့် (ငွေကြေးတူရပါမည်)")}>
            <ComboBox
              className={settingsInput}
              value={v.toAccountId}
              onChange={(e) => setV({ ...v, toAccountId: e.target.value })}
            >
              <option value="">{t("Choose", "ရွေးရန်")}</option>
              {accounts
                .filter((a) => a.id !== v.accountId && a.currency === v.currency)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </ComboBox>
          </SettingsField>
          <SettingsField label={t("Amount", "ပမာဏ")}>
            <input
              className={settingsInput}
              inputMode="decimal"
              value={v.amount}
              onChange={(e) => setV({ ...v, amount: e.target.value })}
            />
          </SettingsField>
          <SettingsField label={t("Date", "ရက်စွဲ")}>
            <input
              className={settingsInput}
              type="date"
              value={v.date}
              onChange={(e) => setV({ ...v, date: e.target.value })}
            />
          </SettingsField>
          <SettingsField label={t("Note", "မှတ်ချက်")}>
            <input
              className={settingsInput}
              maxLength={500}
              value={v.note}
              onChange={(e) => setV({ ...v, note: e.target.value })}
            />
          </SettingsField>
        </div>
      </SettingsForm>
    </section>
  );
}

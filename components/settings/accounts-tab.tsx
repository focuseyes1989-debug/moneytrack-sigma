"use client";
import { formatCurrencyMoney as formatMoney, currencyFlag } from "@/lib/currency-display";
import { useState } from "react";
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
              <h3 className="font-semibold">
                {a.name}
                {a.isDefault && (
                  <span className="ml-2 rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-900">
                    {t("Default", "မူလ")}
                  </span>
                )}
              </h3>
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
  const [v, setV] = useState({
    name: account?.name ?? "",
    type: account?.type ?? "CASH",
    currency: account?.currency ?? "MMK",
    openingBalance: "0",
    version: account?.version,
  });
  return (
    <section className={settingsPanel}>
      <h3 className="mb-4 font-semibold">
        {account ? t("Edit account", "ငွေစာရင်း ပြင်ရန်") : t("New account", "ငွေစာရင်းအသစ်")}
      </h3>
      <SettingsForm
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
            <select
              value={v.type}
              onChange={(e) => setV({ ...v, type: e.target.value as typeof v.type })}
              className={settingsInput}
            >
              {["CASH", "BANK", "CARD", "WALLET"].map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>
          </SettingsField>
          <SettingsField
            label={t("Currency (fixed after creation)", "ငွေကြေး (ဖန်တီးပြီး ပြောင်းမရပါ)")}
          >
            <select
              disabled={!!account}
              value={v.currency}
              onChange={(e) => setV({ ...v, currency: e.target.value as typeof v.currency })}
              className={settingsInput}
            >
              {["MMK", "USD", "THB"].map((c) => (
                <option key={c} value={c} aria-label={c}>
                  {currencyFlag(c)}
                </option>
              ))}
            </select>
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
        <button type="button" disabled={mutation.busy} onClick={onClose} className={settingsButton}>
          {t("Cancel", "မလုပ်တော့ပါ")}
        </button>
      </SettingsForm>
    </section>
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
            <select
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
                  {a.name} · {currencyFlag(a.currency)}
                </option>
              ))}
            </select>
          </SettingsField>
          <SettingsField label={t("To account (same currency)", "လက်ခံအကောင့် (ငွေကြေးတူရပါမည်)")}>
            <select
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
            </select>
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

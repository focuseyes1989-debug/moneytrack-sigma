"use client";
import { useState } from "react";
import { deleteUserSchema } from "@/lib/settings/validation";
import {
  settingsApi,
  useSettingsMutation,
  ProofFields,
  ConfirmDialog,
  SettingsField,
  settingsPanel,
  settingsInput,
  settingsButton,
  useSettingsText,
  useToast,
} from "./ui";
export function DataTab() {
  const t = useSettingsText(),
    mutation = useSettingsMutation(),
    toast = useToast();
  const [file, setFile] = useState<{
      name: string;
      csv: string;
      batchId: string;
    } | null>(null),
    [confirm, setConfirm] = useState<"import" | "delete" | null>(null),
    [proof, setProof] = useState({
      currentPassword: "",
      code: "",
      confirmation: "",
    });
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">{t("Your data", "သင့်အချက်အလက်များ")}</h2>
      <section className={settingsPanel}>
        <h3 className="font-semibold">{t("Export all data", "အချက်အလက်အားလုံး ထုတ်ယူရန်")}</h3>
        <p className="my-4 text-sm text-slate-500">
          {t(
            "Includes accounts, categories, transactions (including deleted), budgets, recurring rules, tags, notification history and preferences. Passwords, 2FA secrets, sessions and attachment image bytes are excluded.",
            "ငွေစာရင်း၊ အမျိုးအစား၊ ဖျက်ထားသောမှတ်တမ်းပါ transaction များ၊ ဘတ်ဂျက်၊ အစီအစဉ်၊ tag၊ အသိပေးချက်နှင့် ဆက်တင်များ ပါဝင်ပါသည်။ စကားဝှက်၊ 2FA secret၊ session နှင့် ပုံဖိုင်များ မပါဝင်ပါ။",
          )}
        </p>
        <div className="flex gap-3">
          {(["json", "csv"] as const).map((format) => (
            <button
              key={format}
              disabled={mutation.busy}
              className={settingsButton}
              onClick={() =>
                mutation.run(
                  async () => {
                    const r = await fetch(`/api/settings/data/export?format=${format}`, {
                      cache: "no-store",
                    });
                    if (!r.ok) throw new Error((await r.json()).code);
                    const url = URL.createObjectURL(await r.blob()),
                      a = document.createElement("a");
                    a.href = url;
                    a.download = `moneytrack-data.${format}`;
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                  },
                  t("Export downloaded.", "ဖိုင် ထုတ်ယူပြီးပါပြီ။"),
                )
              }
            >
              {format.toUpperCase()}
            </button>
          ))}
        </div>
      </section>
      <section className={settingsPanel}>
        <h3 className="font-semibold">
          {t("Import transactions from CSV", "CSV မှ ငွေစာရင်း ထည့်ရန်")}
        </h3>
        <p className="my-3 text-sm leading-relaxed text-slate-500">
          {t(
            "Up to 100 transactions / 1 MB per file. Exact account and category names must already exist. Dates use YYYY-MM-DD; use INCOME, EXPENSE or TRANSFER and MMK, USD or THB. Import adds transactions; it does not restore settings or account opening balances. Reimporting with a new batch creates additional transactions.",
            "တစ်ဖိုင်လျှင် ၁၀၀ ခု၊ 1 MB အထိ ထည့်နိုင်ပါသည်။ အမည်တူ အကောင့်နှင့် အမျိုးအစားများ ရှိရပါမည်။ ရက်စွဲ YYYY-MM-DD၊ အမျိုးအစား INCOME/EXPENSE/TRANSFER နှင့် MMK/USD/THB ကို သုံးပါ။ ဆက်တင်နှင့် အစလက်ကျန်ကို ပြန်မထည့်ပါ။ Batch အသစ်ဖြင့် ပြန်တင်ပါက ငွေစာရင်း ထပ်ထည့်မည်ဖြစ်သည်။",
          )}
        </p>
        <pre className="overflow-auto rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950">
          {
            "date,type,amount,currency,account,toAccount,category,note,tags\n2026-11-01,EXPENSE,5000,MMK,Main Account,,Food,Lunch,food"
          }
        </pre>
        <label className="mt-4 block text-sm">
          {t("Choose CSV file", "CSV ဖိုင် ရွေးပါ")}
          <input
            className="mt-2 block max-w-full"
            type="file"
            accept=".csv,text/csv"
            disabled={mutation.busy}
            onChange={async (e) => {
              const selected = e.target.files?.[0];
              e.target.value = "";
              if (!selected) return;
              if (selected.size > 1024 * 1024) {
                toast(t("File must be at most 1 MB.", "ဖိုင်သည် 1 MB ထက် မပိုရပါ။"), true);
                return;
              }
              setFile({
                name: selected.name,
                csv: await selected.text(),
                batchId: crypto.randomUUID(),
              });
            }}
          />
        </label>
        {file && (
          <div className="mt-4 space-y-3">
            <p className="text-sm">{file.name}</p>
            <pre className="max-h-36 overflow-auto whitespace-pre-wrap break-all rounded-xl border p-3 text-xs">
              {file.csv.slice(0, 1500)}
            </pre>
            <button
              disabled={mutation.busy}
              className={settingsButton}
              onClick={() => setConfirm("import")}
            >
              {t("Review and import", "စစ်ဆေးပြီး ထည့်ရန်")}
            </button>
          </div>
        )}
      </section>
      <section className={`${settingsPanel} border-red-300 dark:border-red-900`}>
        <h3 className="font-semibold text-red-700 dark:text-red-400">
          {t("Delete your account", "သင့်အကောင့်ကို အပြီးဖျက်ရန်")}
        </h3>
        <p className="my-4 text-sm text-slate-500">
          {t(
            "Permanently deletes your profile and all financial records, and revokes every session. Download an export first. Private attachment deletion is queued for the scheduled cleanup job.",
            "ကိုယ်ရေးအချက်အလက်နှင့် ငွေစာရင်းအားလုံးကို အပြီးဖျက်ပြီး session အားလုံး ထွက်ပါမည်။ လိုအပ်ပါက ဖိုင်အရင်ထုတ်ယူပါ။ Private attachment များကို scheduled cleanup ဖြင့် ဖျက်ပါမည်။",
          )}
        </p>
        <button
          className={`${settingsButton} text-red-700 dark:text-red-400`}
          onClick={() => setConfirm("delete")}
        >
          {t("Delete account", "အကောင့်ဖျက်ရန်")}
        </button>
      </section>
      {confirm && (
        <ConfirmDialog
          title={
            confirm === "import"
              ? t("Import these transactions?", "ဤငွေစာရင်းများ ထည့်မည်လား?")
              : t("Permanently delete your account?", "အကောင့်ကို အပြီးဖျက်မည်လား?")
          }
          busy={mutation.busy}
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            if (confirm === "import" && file) {
              let count = 0;
              if (
                await mutation.run(async () => {
                  const result = await settingsApi<{ count: number }>(
                    "/api/settings/data/import",
                    "POST",
                    { batchId: file.batchId, csv: file.csv },
                  );
                  count = result.count;
                }, "")
              ) {
                toast(t(`Imported ${count} transactions.`, `ငွေစာရင်း ${count} ခု ထည့်ပြီးပါပြီ။`));
                setFile(null);
                setConfirm(null);
              }
            } else {
              const v = deleteUserSchema.safeParse(proof);
              if (!v.success) {
                toast(
                  t(
                    "Type DELETE and provide your verification details.",
                    "DELETE ရိုက်ပြီး အတည်ပြုအချက်အလက် ဖြည့်ပါ။",
                  ),
                  true,
                );
                return;
              }
              if (
                await mutation.run(async () => {
                  await settingsApi("/api/settings/data/delete-account", "DELETE", v.data);
                })
              )
                window.location.assign(new URL("/login", window.location.origin).href);
            }
          }}
        >
          {confirm === "import" ? (
            <p className="text-sm">
              {t(
                "All rows are validated before saving. A failure rolls back the entire file. Only active transaction rows from a full data export are imported.",
                "မသိမ်းမီ row အားလုံးကို စစ်ပါမည်။ အမှားရှိပါက တစ်ဖိုင်လုံး မသိမ်းပါ။ Full export မှ active transaction row များကိုသာ ထည့်ပါမည်။",
              )}{" "}
              {file?.name}
            </p>
          ) : (
            <>
              <ProofFields value={proof} onChange={(v) => setProof({ ...proof, ...v })} />
              <SettingsField label={t("Type DELETE to confirm", "အတည်ပြုရန် DELETE ရိုက်ပါ")}>
                <input
                  className={settingsInput}
                  value={proof.confirmation}
                  onChange={(e) => setProof({ ...proof, confirmation: e.target.value })}
                  autoComplete="off"
                />
              </SettingsField>
            </>
          )}
        </ConfirmDialog>
      )}
    </div>
  );
}

"use client";
import Image from "next/image";
import { useState } from "react";
import { signOut } from "next-auth/react";
import { proofSchema } from "@/lib/settings/validation";
import { useDisplayPreferences } from "./display-preferences";
import {
  settingsApi,
  useSettingsMutation,
  useSettingsResource,
  ResourceState,
  SettingsForm,
  SettingsField,
  ProofFields,
  ConfirmDialog,
  settingsInput,
  settingsPanel,
  settingsButton,
  useSettingsText,
} from "./ui";
type SecurityData = {
  devices: {
    id: string;
    label: string;
    createdAt: string;
    lastSeenAt: string;
    expiresAt: string;
  }[];
  currentDeviceId: string;
  twoFactorEnabled: boolean;
  hasPassword: boolean;
  recoveryCodesRemaining: number;
};
export function SecurityTab() {
  const resource = useSettingsResource<SecurityData>("/api/settings/security");
  return resource.data ? (
    <SecurityManager initial={resource.data} reload={resource.reload} />
  ) : (
    <ResourceState error={resource.error} retry={resource.reload} />
  );
}
function SecurityManager({ initial, reload }: { initial: SecurityData; reload: () => void }) {
  const t = useSettingsText(),
    mutation = useSettingsMutation(),
    display = useDisplayPreferences();
  const [proof, setProof] = useState({ currentPassword: "", code: "" }),
    [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null),
    [code, setCode] = useState(""),
    [codes, setCodes] = useState<string[] | null>(null),
    [confirm, setConfirm] = useState<{
      kind: "disable" | "revoke" | "regenerate";
      id?: string;
      others?: boolean;
    } | null>(null);
  if (codes)
    return (
      <section className={settingsPanel}>
        <h2 className="text-xl font-semibold">
          {t("Save your recovery codes", "Recovery ကုဒ်များကို သိမ်းပါ")}
        </h2>
        <p className="my-4 text-sm leading-relaxed">
          {t(
            "2FA is enabled and all sessions have been signed out. These codes are shown only once. Each code works once. Keep them somewhere private; never store them with your password. Sign in with a fresh authenticator code or a recovery code.",
            "2FA ဖွင့်ပြီး session အားလုံး ထွက်ပြီးပါပြီ။ ဤကုဒ်များကို တစ်ကြိမ်သာ ပြပါမည်။ တစ်ကုဒ်လျှင် တစ်ကြိမ်သာ သုံးနိုင်ပါသည်။ သီးသန့်နေရာတွင် သိမ်းပါ။ ကုဒ်အသစ် သို့မဟုတ် recovery ကုဒ်ဖြင့် ပြန်ဝင်ပါ။",
          )}
        </p>
        <ul className="grid gap-2 rounded-xl bg-slate-50 p-4 font-mono text-xs dark:bg-slate-950 sm:grid-cols-2">
          {codes.map((code) => (
            <li key={code}>{code}</li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            className={settingsButton}
            onClick={() => {
              const url = URL.createObjectURL(
                  new Blob(
                    [
                      `MoneyTrack recovery codes\nEach code can be used once.\n\n${codes.join("\n")}`,
                    ],
                    { type: "text/plain" },
                  ),
                ),
                a = document.createElement("a");
              a.href = url;
              a.download = "moneytrack-recovery-codes.txt";
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
          >
            {t("Download codes", "ကုဒ်ဖိုင် သိမ်းရန်")}
          </button>
          <button className={settingsButton} onClick={() => signOut({ redirectTo: "/login" })}>
            {t("Saved — sign in again", "သိမ်းပြီးပါပြီ — ပြန်ဝင်ရန်")}
          </button>
        </div>
      </section>
    );
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">{t("Security", "လုံခြုံရေး")}</h2>
      <section className={settingsPanel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold">{t("Active sessions", "ဝင်ရောက်ထားသော session များ")}</h3>
          <button
            disabled={mutation.busy}
            onClick={() => setConfirm({ kind: "revoke", others: true })}
            className={settingsButton}
          >
            {t("Sign out other sessions", "အခြား session များ ထွက်ရန်")}
          </button>
        </div>
        <p className="my-3 text-xs text-slate-500">
          {t(
            "Up to 50 current sessions. Browser labels are reported by the browser and are not verified device identities.",
            "လက်ရှိ session ၅၀ အထိ ပြထားသည်။ Browser အမည်များသည် browser က ပေးထားခြင်းသာဖြစ်သည်။",
          )}
        </p>
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {initial.devices.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm">{d.label}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {t("Last active", "နောက်ဆုံးအသုံးပြုချိန်")}: {display.date(d.lastSeenAt)}
                  {d.id === initial.currentDeviceId ? ` · ${t("This session", "ဤ session")}` : ""}
                </p>
              </div>
              <button
                disabled={mutation.busy}
                className={settingsButton}
                onClick={() => setConfirm({ kind: "revoke", id: d.id })}
              >
                {t("Sign out", "အကောင့်ထွက်ရန်")}
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className={settingsPanel}>
        <h3 className="font-semibold">
          {t("Two-factor authentication (TOTP)", "အဆင့်နှစ်ဆင့် အတည်ပြုခြင်း (TOTP)")}
        </h3>
        <p className="my-3 text-sm text-slate-500">
          {initial.twoFactorEnabled
            ? t(
                `Enabled · ${initial.recoveryCodesRemaining} recovery codes remaining.`,
                `ဖွင့်ထားသည် · recovery ကုဒ် ${initial.recoveryCodesRemaining} ခု ကျန်သည်။`,
              )
            : t(
                "Add an authenticator app such as Google Authenticator. Email/password and Google sign-in will both require your second factor.",
                "Authenticator app တစ်ခုဖြင့် ချိတ်ဆက်ပါ။ Email/password နှင့် Google ဖြင့် ဝင်ရောက်မှုနှစ်မျိုးလုံးတွင် 2FA ကုဒ် လိုအပ်ပါမည်။",
              )}
        </p>
        {initial.twoFactorEnabled ? (
          <>
            <ProofFields value={proof} onChange={setProof} />
            <button
              disabled={mutation.busy}
              className={`${settingsButton} mt-4 text-red-700 dark:text-red-400`}
              onClick={() => setConfirm({ kind: "disable" })}
            >
              {t("Disable 2FA", "2FA ပိတ်ရန်")}
            </button>
            <button
              disabled={mutation.busy}
              className={settingsButton + " ml-2 mt-4"}
              onClick={() => setConfirm({ kind: "regenerate" })}
            >
              {t("Replace recovery codes", "Recovery ကုဒ်အသစ်များ ရယူရန်")}
            </button>
          </>
        ) : !setup ? (
          <SettingsForm
            schema={proofSchema}
            value={proof}
            busy={mutation.busy}
            onSave={(v) =>
              mutation.run(
                async () => {
                  setSetup(
                    await settingsApi("/api/settings/two-factor", "POST", {
                      action: "setup",
                      ...v,
                    }),
                  );
                  setProof({ currentPassword: "", code: "" });
                },
                t("Scan the QR code and confirm setup.", "QR ကို scan လုပ်ပြီး setup အတည်ပြုပါ။"),
              )
            }
          >
            <ProofFields value={proof} onChange={setProof} />
          </SettingsForm>
        ) : (
          <div className="space-y-4">
            <Image
              unoptimized
              src={setup.qr}
              alt={t("Scan with your authenticator app", "Authenticator app ဖြင့် scan လုပ်ပါ")}
              width={200}
              height={200}
            />
            <p className="text-sm">
              {t(
                "Or enter this setup key (expires in 10 minutes):",
                "သို့မဟုတ် ဤ setup key ကို ဖြည့်ပါ (၁၀ မိနစ်အတွင်း):",
              )}
            </p>
            <code className="block break-all rounded-lg border p-3 text-xs">{setup.secret}</code>
            <SettingsField label={t("Six-digit authenticator code", "Authenticator ကုဒ် ၆ လုံး")}>
              <input
                value={code}
                maxLength={6}
                inputMode="numeric"
                autoComplete="one-time-code"
                onChange={(e) => setCode(e.target.value)}
                className={settingsInput}
              />
            </SettingsField>
            <p className="text-xs text-slate-500">
              {t(
                "Confirming signs out all sessions. Save the recovery codes on the next screen before leaving.",
                "အတည်ပြုပြီးပါက session အားလုံး ထွက်ပါမည်။ နောက်စာမျက်နှာတွင် recovery ကုဒ်များကို မထွက်မီ သိမ်းပါ။",
              )}
            </p>
            <button
              disabled={mutation.busy || !/^\d{6}$/.test(code)}
              className={settingsButton}
              onClick={() =>
                mutation.run(async () => {
                  const result = await settingsApi<{ recoveryCodes: string[] }>(
                    "/api/settings/two-factor",
                    "POST",
                    { action: "enable", code },
                  );
                  setCodes(result.recoveryCodes);
                  setSetup(null);
                })
              }
            >
              {t("Enable 2FA", "2FA ဖွင့်ရန်")}
            </button>
            <button className={`${settingsButton} ml-2`} onClick={() => setSetup(null)}>
              {t("Cancel", "မလုပ်တော့ပါ")}
            </button>
          </div>
        )}
      </section>
      {confirm && (
        <ConfirmDialog
          title={
            confirm.kind === "regenerate"
              ? t(
                  "Replace recovery codes and sign out all sessions?",
                  "Recovery ကုဒ်များကို အစားထိုးပြီး session အားလုံး ထွက်မည်လား?",
                )
              : confirm.kind === "disable"
                ? t(
                    "Disable 2FA and sign out all sessions?",
                    "2FA ပိတ်ပြီး session အားလုံး ထွက်မည်လား?",
                  )
                : t("Sign out selected sessions?", "ရွေးထားသော session များ ထွက်မည်လား?")
          }
          busy={mutation.busy}
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            if (confirm.kind === "regenerate") {
              await mutation.run(async () => {
                const result = await settingsApi<{ recoveryCodes: string[] }>(
                  "/api/settings/two-factor",
                  "POST",
                  { action: "regenerate", ...proof },
                );
                setCodes(result.recoveryCodes);
                setConfirm(null);
              });
            } else if (confirm.kind === "disable") {
              if (
                await mutation.run(async () => {
                  await settingsApi("/api/settings/two-factor", "POST", {
                    action: "disable",
                    ...proof,
                  });
                })
              )
                await signOut({ redirectTo: "/login" });
            } else if (
              await mutation.run(async () => {
                await settingsApi("/api/settings/security", "DELETE", {
                  id: confirm.id,
                  others: confirm.others,
                });
              })
            ) {
              if (confirm.id === initial.currentDeviceId) await signOut({ redirectTo: "/login" });
              else {
                setConfirm(null);
                reload();
              }
            }
          }}
        >
          <p className="text-sm">
            {t(
              "Revoked sessions can no longer access protected pages or APIs.",
              "ရုပ်သိမ်းထားသော session များဖြင့် protected စာမျက်နှာနှင့် API များကို သုံး၍မရတော့ပါ။",
            )}
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}

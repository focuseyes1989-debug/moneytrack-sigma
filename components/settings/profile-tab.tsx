"use client";
import Image from "next/image";
import { useState } from "react";
import { signOut } from "next-auth/react";
import { profileSchema, emailChangeSchema, changePasswordSchema } from "@/lib/settings/validation";
import {
  settingsApi,
  useSettingsMutation,
  useSettingsResource,
  ResourceState,
  SettingsField,
  SettingsForm,
  ProofFields,
  ConfirmDialog,
  settingsInput,
  settingsPanel,
  settingsButton,
  useSettingsText,
} from "./ui";
export type ProfileData = {
  name: string | null;
  email: string | null;
  image: string | null;
  currency: "MMK" | "USD" | "THB";
  language: "my" | "en";
  theme: "SYSTEM" | "LIGHT" | "DARK";
  timeZone: string;
  dateFormat: "yyyy-MM-dd" | "dd/MM/yyyy" | "MM/dd/yyyy";
  firstDayOfWeek: 0 | 1;
};
export function ProfileTab() {
  const resource = useSettingsResource<ProfileData>("/api/settings/profile");
  return resource.data ? (
    <ProfileForms initial={resource.data} />
  ) : (
    <ResourceState error={resource.error} retry={resource.reload} />
  );
}
function ProfileForms({ initial }: { initial: ProfileData }) {
  const t = useSettingsText(),
    mutation = useSettingsMutation();
  const [name, setName] = useState(initial.name ?? ""),
    [image, setImage] = useState(initial.image),
    [email, setEmail] = useState(initial.email ?? ""),
    [emailProof, setEmailProof] = useState({ currentPassword: "", code: "" }),
    [password, setPassword] = useState({
      currentPassword: "",
      code: "",
      newPassword: "",
      confirmPassword: "",
    });
  const [confirm, setConfirm] = useState<"email" | "password" | "avatar" | null>(null);
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">{t("Profile", "ကိုယ်ရေးအချက်အလက်")}</h2>
      <section className={settingsPanel}>
        <h3 className="mb-4 font-semibold">{t("Your profile", "သင့်အချက်အလက်")}</h3>
        <div className="mb-5 flex flex-wrap items-center gap-4">
          {image ? (
            <Image
              unoptimized
              width={80}
              height={80}
              src={image}
              alt={t("Your avatar", "သင့်ကိုယ်ပုံ")}
              referrerPolicy="no-referrer"
              className="h-20 w-20 rounded-full object-cover"
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-3xl text-emerald-900"
            >
              {name.slice(0, 1) || "M"}
            </div>
          )}
          <label className="text-sm">
            {t(
              "Upload avatar · JPG/PNG/WebP · up to 1 MB",
              "ကိုယ်ပုံတင်ရန် · JPG/PNG/WebP · 1 MB အထိ",
            )}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={mutation.busy}
              className="mt-2 block max-w-full text-xs"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                await mutation.run(async () => {
                  if (
                    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
                    file.size > 1024 * 1024
                  )
                    throw new Error("invalidInput");
                  const r = await fetch("/api/settings/avatar", {
                    method: "POST",
                    headers: { "Content-Type": file.type },
                    body: file,
                  });
                  if (!r.ok) throw new Error((await r.json()).code);
                  setImage((await r.json()).image);
                });
              }}
            />
          </label>
          {image && (
            <button
              disabled={mutation.busy}
              type="button"
              onClick={() => setConfirm("avatar")}
              className={settingsButton}
            >
              {t("Remove", "ဖယ်ရန်")}
            </button>
          )}
        </div>
        <SettingsForm
          schema={profileSchema}
          value={{ name }}
          busy={mutation.busy}
          onSave={(v) =>
            mutation.run(async () => {
              await settingsApi("/api/settings/profile", "PATCH", v);
            })
          }
        >
          <SettingsField label={t("Name", "အမည်")}>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              autoComplete="name"
              className={settingsInput}
            />
          </SettingsField>
          <p className="text-sm text-slate-500">{initial.email}</p>
        </SettingsForm>
      </section>
      <section className={settingsPanel}>
        <h3 className="mb-4 font-semibold">{t("Change email", "အီးမေးလ် ပြောင်းရန်")}</h3>
        <p className="mb-4 text-sm text-slate-500">
          {t(
            "Your current address stays active until the new address is verified. Verification signs out all sessions.",
            "လိပ်စာအသစ်ကို အတည်ပြုသည်အထိ လက်ရှိလိပ်စာ ဆက်အသုံးပြုနိုင်ပါသည်။ အတည်ပြုပြီးပါက session အားလုံး ထွက်ပါမည်။",
          )}
        </p>
        <SettingsForm
          schema={emailChangeSchema}
          value={{ email, ...emailProof }}
          busy={mutation.busy}
          onSave={async () => setConfirm("email")}
        >
          <SettingsField label={t("New email", "အီးမေးလ်အသစ်")}>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              className={settingsInput}
            />
          </SettingsField>
          <ProofFields value={emailProof} onChange={setEmailProof} />
        </SettingsForm>
      </section>
      <section className={settingsPanel}>
        <h3 className="mb-4 font-semibold">
          {t("Change or set password", "စကားဝှက် ပြောင်းရန်/သတ်မှတ်ရန်")}
        </h3>
        <SettingsForm
          schema={changePasswordSchema}
          value={password}
          busy={mutation.busy}
          onSave={async () => setConfirm("password")}
        >
          <ProofFields value={password} onChange={(v) => setPassword({ ...password, ...v })} />
          <SettingsField
            label={t(
              "New password (12+ characters, up to 72 UTF-8 bytes)",
              "စကားဝှက်အသစ် (စာလုံး ၁၂ လုံးနှင့်အထက်၊ UTF-8 bytes ၇၂ အထိ)",
            )}
          >
            <input
              type="password"
              autoComplete="new-password"
              value={password.newPassword}
              onChange={(e) => setPassword({ ...password, newPassword: e.target.value })}
              className={settingsInput}
            />
          </SettingsField>
          <SettingsField label={t("Confirm new password", "စကားဝှက်အသစ် ထပ်ဖြည့်ပါ")}>
            <input
              type="password"
              autoComplete="new-password"
              value={password.confirmPassword}
              onChange={(e) => setPassword({ ...password, confirmPassword: e.target.value })}
              className={settingsInput}
            />
          </SettingsField>
        </SettingsForm>
      </section>
      {confirm && (
        <ConfirmDialog
          title={
            confirm === "email"
              ? t(
                  "Send verification to the new email?",
                  "အီးမေးလ်အသစ်သို့ အတည်ပြုလင့်ခ် ပို့မည်လား?",
                )
              : confirm === "password"
                ? t(
                    "Change password and sign out all sessions?",
                    "စကားဝှက်ပြောင်းပြီး session အားလုံး ထွက်မည်လား?",
                  )
                : t("Remove avatar?", "ကိုယ်ပုံကို ဖယ်မည်လား?")
          }
          busy={mutation.busy}
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            if (confirm === "email") {
              if (
                await mutation.run(
                  async () => {
                    await settingsApi("/api/settings/email", "POST", {
                      email,
                      ...emailProof,
                    });
                    setEmailProof({ currentPassword: "", code: "" });
                  },
                  t("Verification email sent.", "အတည်ပြုအီးမေးလ် ပို့ပြီးပါပြီ။"),
                )
              )
                setConfirm(null);
            } else if (confirm === "password") {
              if (
                await mutation.run(async () => {
                  await settingsApi("/api/settings/password", "POST", password);
                })
              )
                await signOut({ redirectTo: "/login" });
            } else if (
              await mutation.run(async () => {
                await settingsApi("/api/settings/avatar", "DELETE");
                setImage(null);
              })
            )
              setConfirm(null);
          }}
        >
          <p className="text-sm">
            {confirm === "email"
              ? email
              : confirm === "avatar"
                ? t("This removes your profile picture.", "သင့်ကိုယ်ပုံကို ဖယ်ပါမည်။")
                : t(
                    "You will need to sign in again after changing your password.",
                    "စကားဝှက် ပြောင်းပြီးပါက အကောင့်ပြန်ဝင်ရပါမည်။",
                  )}
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}

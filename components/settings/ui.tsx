"use client";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { useToast as useDesignToast } from "@/components/ui/use-toast";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalTitle,
  ModalDescription,
  ModalFooter,
} from "@/components/ui/modal";
import { useLanguage } from "@/components/auth/language";
export const settingsInput = "mt-control mt-1";
export const settingsButton = "mt-button";
export const primaryButton = buttonVariants();
export const settingsPanel = "mt-panel p-5 sm:p-6";
export function useSettingsText() {
  const { language } = useLanguage();
  return (en: string, my: string) => (language === "my" ? my : en);
}
export function useToast() {
  const { toast } = useDesignToast();
  return (text: string, error = false) => {
    toast({ title: text, variant: error ? "destructive" : "success" });
  };
}
export async function settingsApi<T = Record<string, unknown>>(
  url: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const r = await fetch(url, {
    method,
    cache: "no-store",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const value = await r.json();
  if (!r.ok) throw new Error(value.code ?? "serverError");
  return value as T;
}
export function errorMessage(code: string, t: ReturnType<typeof useSettingsText>) {
  const messages: Record<string, [string, string]> = {
    invalidProof: [
      "Check your current password and use a fresh 2FA or recovery code.",
      "လက်ရှိစကားဝှက်နှင့် 2FA/recovery ကုဒ်အသစ်ကို စစ်ဆေးပါ။",
    ],
    recentLoginRequired: [
      "Sign out and sign in with Google again, then retry within 10 minutes.",
      "Google ဖြင့် အကောင့်ပြန်ဝင်ပြီး ၁၀ မိနစ်အတွင်း ပြန်ကြိုးစားပါ။",
    ],
    conflict: [
      "This record changed. Refresh and try again.",
      "အချက်အလက် ပြောင်းထားပါသည်။ စာမျက်နှာ ပြန်ဖွင့်ပါ။",
    ],
    accountHasLoan: [
      "Repay or cancel outstanding account loans before deleting this account.",
      "Account မဖျက်မီ ကျန်အကြွေးများကို ပြန်ဆပ် သို့မဟုတ် ပယ်ဖျက်ပါ။",
    ],
    accountHasBalance: [
      "Transfer the remaining balance before deleting this account.",
      "ဤငွေစာရင်းကို မဖျက်မီ လက်ကျန်ငွေကို လွှဲပါ။",
    ],
    duplicateName: [
      "An account with that name already exists, including archived accounts.",
      "ဤအမည်ဖြင့် ငွေစာရင်း ရှိပြီးသားဖြစ်ပါသည်။",
    ],
    emailUnavailable: [
      "That email is unavailable or is already your current address.",
      "ဤအီးမေးလ်ကို အသုံးပြု၍မရပါ သို့မဟုတ် လက်ရှိအီးမေးလ် ဖြစ်နေပါသည်။",
    ],
    mailNotConfigured: [
      "Email delivery is not configured.",
      "အီးမေးလ်ဝန်ဆောင်မှု မချိတ်ဆက်ရသေးပါ။",
    ],
    mailFailed: ["Email could not be sent. Please retry.", "အီးမေးလ် ပို့၍မရပါ။ ပြန်ကြိုးစားပါ။"],
    tooManyRequests: [
      "Too many attempts. Try again in 15 minutes.",
      "အကြိမ်များနေပါသည်။ ၁၅ မိနစ်ကြာမှ ပြန်ကြိုးစားပါ။",
    ],
    invalidCsv: [
      "Check the CSV headers, quoting and row format.",
      "CSV ခေါင်းစဉ်၊ စာကြောင်းနှင့် ဖော်မတ်ကို စစ်ဆေးပါ။",
    ],
    invalidCsvRow: [
      "A CSV row is invalid. Check names, currency, category type, amounts and dates.",
      "CSV row မှာ အမည်၊ ငွေကြေး၊ အမျိုးအစား၊ ပမာဏနှင့် ရက်စွဲကို စစ်ပါ။",
    ],
    importRowLimit: [
      "Import 1–100 transactions per file.",
      "တစ်ဖိုင်လျှင် ငွေစာရင်း ၁ မှ ၁၀၀ အထိ ထည့်ပါ။",
    ],
    exportTooLarge: [
      "This export exceeds the 20,000-record limit. Contact your administrator for a database export.",
      "မှတ်တမ်း ၂၀၀၀၀ ထက် များနေပါသည်။ Database export အတွက် တာဝန်ရှိသူကို ဆက်သွယ်ပါ။",
    ],
    setupExpired: ["Setup expired. Start again.", "Setup သက်တမ်းကုန်ပါပြီ။ ပြန်စပါ။"],
  };
  return messages[code]
    ? t(...messages[code])
    : t(
        "Could not complete the request. Check your connection and try again.",
        "လုပ်ဆောင်၍မရပါ။ ချိတ်ဆက်မှုကို စစ်ပြီး ပြန်ကြိုးစားပါ။",
      );
}
export function useSettingsMutation() {
  const [busy, setBusy] = useState(false),
    toast = useToast(),
    t = useSettingsText();
  return {
    busy,
    run: async (fn: () => Promise<void>, success = t("Saved.", "သိမ်းပြီးပါပြီ။")) => {
      setBusy(true);
      try {
        await fn();
        if (success) toast(success);
        return true;
      } catch (e) {
        toast(errorMessage(e instanceof Error ? e.message : "", t), true);
        return false;
      } finally {
        setBusy(false);
      }
    },
  };
}
export function useSettingsResource<T>(url: string) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(false),
    [revision, setRevision] = useState(0);
  useEffect(() => {
    let live = true;
    settingsApi<T>(url)
      .then((v) => {
        if (live) {
          setData(v);
          setError(false);
        }
      })
      .catch(() => {
        if (live) setError(true);
      });
    return () => {
      live = false;
    };
  }, [url, revision]);
  return { data, error, reload: () => setRevision((v) => v + 1) };
}
export function ResourceState({ error, retry }: { error: boolean; retry: () => void }) {
  const t = useSettingsText();
  return error ? (
    <p role="alert">
      {t("Could not load settings.", "ဆက်တင်များ ရယူ၍မရပါ။")}{" "}
      <button onClick={retry} className="underline">
        {t("Retry", "ပြန်ကြိုးစားရန်")}
      </button>
    </p>
  ) : (
    <div
      className="h-48 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800"
      aria-label={t("Loading settings", "ဆက်တင်များ ရယူနေသည်")}
      role="status"
    />
  );
}
export function SettingsField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      {children}
    </label>
  );
}
export function SettingsForm<T extends z.ZodTypeAny>({
  schema,
  value,
  onSave,
  children,
  busy = false,
  onCancel,
}: {
  schema: T;
  onCancel?: () => void;
  value: unknown;
  onSave: (value: z.output<T>) => Promise<unknown>;
  children: React.ReactNode;
  busy?: boolean;
}) {
  const [errors, setErrors] = useState<string[]>([]),
    t = useSettingsText();
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const parsed = schema.safeParse(value);
        if (!parsed.success) {
          setErrors(
            parsed.error.issues.map(
              (issue) =>
                `${issue.path.join(".")}: ${t("Check this value.", "ဤအချက်အလက်ကို စစ်ပါ။")}`,
            ),
          );
          return;
        }
        setErrors([]);
        await onSave(parsed.data);
      }}
    >
      {children}
      {errors.length > 0 && (
        <ul role="alert" className="text-sm text-red-600">
          {errors.map((error, i) => (
            <li key={i}>{error}</li>
          ))}
        </ul>
      )}
      <div
        className={
          onCancel
            ? "flex items-center justify-end gap-3 border-t border-border pt-4 [&>button]:min-h-11 [&>button]:flex-1 sm:[&>button]:flex-none sm:[&>button]:min-w-24"
            : undefined
        }
      >
        {onCancel && (
          <button type="button" disabled={busy} onClick={onCancel} className={settingsButton}>
            {t("Cancel", "မလုပ်တော့ပါ")}
          </button>
        )}
        <button disabled={busy} className={primaryButton}>
          {busy ? t("Saving…", "သိမ်းနေသည်…") : t("Save", "သိမ်းရန်")}
        </button>
      </div>
    </form>
  );
}
export function ProofFields({
  value,
  onChange,
}: {
  value: { currentPassword: string; code: string };
  onChange: (v: { currentPassword: string; code: string }) => void;
}) {
  const t = useSettingsText();
  return (
    <div className="space-y-3">
      <SettingsField label={t("Current password", "လက်ရှိစကားဝှက်")}>
        <input
          type="password"
          autoComplete="current-password"
          maxLength={72}
          value={value.currentPassword}
          onChange={(e) => onChange({ ...value, currentPassword: e.target.value })}
          className={settingsInput}
        />
      </SettingsField>
      <SettingsField
        label={t(
          "Fresh 2FA or recovery code (if enabled)",
          "2FA သို့မဟုတ် recovery ကုဒ်အသစ် (ဖွင့်ထားလျှင်)",
        )}
      >
        <input
          autoComplete="one-time-code"
          maxLength={64}
          value={value.code}
          onChange={(e) => onChange({ ...value, code: e.target.value })}
          className={settingsInput}
        />
      </SettingsField>
      <p className="text-xs leading-relaxed text-slate-500">
        {t(
          "Google-only accounts: sign in again within 10 minutes; leave password empty. Use a new authenticator code if you just signed in with 2FA.",
          "Google သီးသန့်အကောင့်များသည် ၁၀ မိနစ်အတွင်း အကောင့်ပြန်ဝင်ထားပြီး စကားဝှက်ကို အလွတ်ထားပါ။ 2FA ဖြင့် ယခုဝင်ထားပါက နောက်ကုဒ်အသစ်ကို သုံးပါ။",
        )}
      </p>
    </div>
  );
}
export function ConfirmDialog({
  title,
  children,
  onClose,
  onConfirm,
  busy = false,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  busy?: boolean;
}) {
  const t = useSettingsText(),
    cancel = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(
    typeof document === "undefined"
      ? null
      : document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null,
  );
  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <ModalContent
        showCloseButton={!busy}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          cancel.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          opener.current?.focus();
        }}
        onEscapeKeyDown={(event) => {
          if (busy) event.preventDefault();
        }}
        onPointerDownOutside={(event) => event.preventDefault()}
      >
        <ModalHeader>
          <ModalTitle>{title}</ModalTitle>
          <ModalDescription>
            {t("Review this action before confirming.", "အတည်မပြုမီ လုပ်ဆောင်ချက်ကို စစ်ဆေးပါ။")}
          </ModalDescription>
        </ModalHeader>
        <div className="space-y-4">{children}</div>
        <ModalFooter>
          <Button ref={cancel} variant="outline" disabled={busy} onClick={onClose}>
            {t("Cancel", "မလုပ်တော့ပါ")}
          </Button>
          <Button variant="destructive" loading={busy} onClick={() => onConfirm()}>
            {t("Confirm", "အတည်ပြုရန်")}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

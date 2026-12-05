"use client";
import { forwardRef, type InputHTMLAttributes } from "react";
import { useLanguage } from "./language";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export const Field = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & {
    label: string;
    error?: string;
    hint?: string;
  }
>(function Field({ label, error, hint, id, ...props }, ref) {
  const { t } = useLanguage();
  const fieldId = id ?? props.name;
  return (
    <div>
      <Label htmlFor={fieldId} className="mb-2 block">
        {t(label)}
      </Label>
      <Input
        {...props}
        id={fieldId}
        ref={ref}
        aria-invalid={!!error}
        aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined}
        className="h-12"
      />
      {hint && (
        <p id={`${fieldId}-hint`} className="mt-2 text-xs leading-relaxed text-muted-foreground">
          {t(hint)}
        </p>
      )}
      {error && (
        <p id={`${fieldId}-error`} className="mt-2 text-sm text-expense-text">
          {t(error)}
        </p>
      )}
    </div>
  );
});
export function SubmitButton({ busy, label }: { busy: boolean; label: string }) {
  const { t } = useLanguage();
  return (
    <Button loading={busy} type="submit" size="lg" className="w-full">
      {t(busy ? "busy" : label)}
    </Button>
  );
}
export function Feedback({ code, success = false }: { code: string; success?: boolean }) {
  const { t } = useLanguage();
  return code ? (
    <p
      role={success ? "status" : "alert"}
      className={`rounded-xl p-3 text-sm leading-loose ${success ? "bg-income-subtle text-income-text" : "bg-expense-subtle text-expense-text"}`}
    >
      {t(code)}
    </p>
  ) : null;
}
export function FormHeading({ title, hint }: { title: string; hint: string }) {
  const { t } = useLanguage();
  return (
    <div className="mb-7">
      <h2 className="text-2xl font-semibold leading-relaxed">{t(title)}</h2>
      <p className="mt-2 text-sm leading-loose text-muted-foreground">{t(hint)}</p>
    </div>
  );
}
export async function postAuth(
  path: string,
  data: unknown,
): Promise<{ code: string; ok: boolean }> {
  try {
    const response = await fetch(`/api/auth/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await response.json();
    return {
      code: typeof result.code === "string" ? result.code : "serverError",
      ok: response.ok,
    };
  } catch {
    return { code: "networkError", ok: false };
  }
}

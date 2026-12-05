"use client";
import Link from "next/link";
import { GoogleLogo } from "./google-logo";
import { signIn } from "next-auth/react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { registerSchema } from "@/lib/auth/validation";
import { useLanguage } from "./language";
import { Field, Feedback, FormHeading, SubmitButton, postAuth } from "./form-ui";

export function RegisterForm({ googleEnabled = false }: { googleEnabled?: boolean }) {
  const { t, language } = useLanguage();
  const [result, setResult] = useState({ code: "", ok: false });
  const [googleBusy, setGoogleBusy] = useState(false);
  const {
    register,
    handleSubmit,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof registerSchema>, unknown, z.output<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { language: "my" },
  });
  const submit = handleSubmit(async (data) => {
    setResult({ code: "", ok: false });
    const response = await postAuth("register", { ...data, language });
    setResult(response);
    if (response.ok) {
      resetField("password");
      resetField("confirmPassword");
    }
  });
  return (
    <>
      <FormHeading title="register" hint="registerHint" />
      {googleEnabled && (
        <div className="mb-6 space-y-3">
          <button
            type="button"
            className="mt-button w-full"
            disabled={googleBusy || isSubmitting}
            onClick={async () => {
              setGoogleBusy(true);
              try {
                await signIn("google", { redirectTo: "/dashboard" });
              } catch {
                setResult({ code: "oauthError", ok: false });
                setGoogleBusy(false);
              }
            }}
          >
            <GoogleLogo />
            {t("google")}
          </button>
          <p className="text-sm text-muted-foreground">
            {language === "my"
              ? "အကောင့်အသစ်အတွက် Google ဖြင့် ဆက်သွားပါ။ အောက်ပါ email/password ဖောင်သည် ဖိတ်ခေါ်ထားသော အသုံးပြုသူများအတွက်သာ ဖြစ်သည်။"
              : "New users: continue with Google. Email/password registration below is for invited users only."}
          </p>
        </div>
      )}
      <form onSubmit={submit} className="space-y-5" noValidate>
        <Field
          label="name"
          autoComplete="name"
          {...register("name")}
          error={errors.name?.message}
        />
        <Field
          label="email"
          type="email"
          autoComplete="email"
          {...register("email")}
          error={errors.email?.message}
        />
        <Field
          label="password"
          type="password"
          autoComplete="new-password"
          hint="passwordHint"
          {...register("password")}
          error={errors.password?.message}
        />
        <Field
          label="confirmPassword"
          type="password"
          autoComplete="new-password"
          {...register("confirmPassword")}
          error={errors.confirmPassword?.message}
        />
        <Feedback code={result.code} success={result.ok} />
        <SubmitButton busy={isSubmitting || googleBusy} label="register" />
      </form>
      <p className="mt-6 text-center text-sm leading-loose text-muted-foreground">
        {t("haveAccount")}{" "}
        <Link className="auth-link" href="/login">
          {t("login")}
        </Link>
      </p>
    </>
  );
}

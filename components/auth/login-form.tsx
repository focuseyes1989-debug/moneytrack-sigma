"use client";
import Link from "next/link";
import { GoogleLogo } from "./google-logo";
import { signIn } from "next-auth/react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { loginSchema } from "@/lib/auth/validation";
import { useLanguage } from "./language";
import { Field, Feedback, FormHeading, SubmitButton } from "./form-ui";

export function LoginForm({
  googleEnabled = false,
  oauthError = false,
}: {
  googleEnabled?: boolean;
  oauthError?: boolean;
}) {
  const { t, language } = useLanguage();
  const [code, setCode] = useState(oauthError ? "oauthError" : "");
  const [googleBusy, setGoogleBusy] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  });
  const submit = handleSubmit(async (data) => {
    setCode("");
    try {
      const result = await signIn("credentials", {
        ...data,
        redirect: false,
        redirectTo: "/dashboard",
      });
      if (result?.error || !result?.ok) setCode("invalidCredentials");
      else window.location.assign(result.url ?? new URL("/dashboard", window.location.origin).href);
    } catch {
      setCode("networkError");
    }
  });
  return (
    <>
      <FormHeading title="login" hint="loginHint" />
      <form onSubmit={submit} className="space-y-5" noValidate>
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
          autoComplete="current-password"
          {...register("password")}
          error={errors.password?.message}
        />
        <label className="block text-sm">
          {language === "my" ? "2FA ကုဒ် (ဖွင့်ထားလျှင်)" : "2FA or recovery code (if enabled)"}
          <input
            {...register("code")}
            autoComplete="one-time-code"
            className="mt-control mt-2"
            maxLength={64}
          />
        </label>
        <div className="flex justify-end">
          <Link className="auth-link text-sm" href="/forgot-password">
            {t("forgot")}
          </Link>
        </div>
        <Feedback code={code} />
        <SubmitButton busy={isSubmitting || googleBusy} label="login" />
      </form>
      {googleEnabled && (
        <button
          type="button"
          disabled={isSubmitting || googleBusy}
          className="mt-button mt-4 w-full"
          onClick={async () => {
            setGoogleBusy(true);
            try {
              await signIn("google", { redirectTo: "/dashboard" });
            } catch {
              setCode("oauthError");
              setGoogleBusy(false);
            }
          }}
        >
          <GoogleLogo />
          {t("google")}
        </button>
      )}
      <div className="mt-6 space-y-3 text-center text-sm leading-loose text-muted-foreground">
        <p>
          {t("noAccount")}{" "}
          <Link className="auth-link" href="/register">
            {t("register")}
          </Link>
        </p>
        <p>
          <Link className="auth-link" href="/resend-verification">
            {t("resend")}
          </Link>
        </p>
      </div>
    </>
  );
}

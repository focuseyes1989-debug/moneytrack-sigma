"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { emailSchema, resetSchema, tokenSchema } from "@/lib/auth/validation";
import { useLanguage } from "./language";
import { Field, Feedback, FormHeading, SubmitButton, postAuth } from "./form-ui";

function BackLogin() {
  const { t } = useLanguage();
  return (
    <p className="mt-6 text-center text-sm">
      <Link className="auth-link" href="/login">
        {t("backLogin")}
      </Link>
    </p>
  );
}

export function EmailRequestForm({ kind }: { kind: "forgot-password" | "resend-verification" }) {
  const [result, setResult] = useState({ code: "", ok: false });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof emailSchema>>({ resolver: zodResolver(emailSchema) });
  return (
    <>
      <FormHeading
        title={kind === "forgot-password" ? "reset" : "resend"}
        hint={kind === "forgot-password" ? "forgotHint" : "verifyHint"}
      />
      <form
        className="space-y-5"
        noValidate
        onSubmit={handleSubmit(async (data) => {
          setResult({ code: "", ok: false });
          setResult(await postAuth(kind, data));
        })}
      >
        <Field
          label="email"
          type="email"
          autoComplete="email"
          {...register("email")}
          error={errors.email?.message}
        />
        <Feedback code={result.code} success={result.ok} />
        <SubmitButton busy={isSubmitting} label={kind === "forgot-password" ? "reset" : "resend"} />
      </form>
      <BackLogin />
    </>
  );
}

function useFragmentToken() {
  const [token, setToken] = useState("");
  const [ready, setReady] = useState(false);
  const read = useRef(false);
  useEffect(() => {
    if (read.current) return;
    read.current = true;
    setToken(new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "");
    // Scrub browser history after reading; retain token only in component memory.
    window.history.replaceState(null, "", window.location.pathname);
    setReady(true);
  }, []);
  return { token, ready };
}

export function ResetPasswordForm() {
  const { token, ready } = useFragmentToken();
  const [result, setResult] = useState({ code: "", ok: false });
  const {
    register,
    handleSubmit,
    setValue,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema) });
  useEffect(() => {
    setValue("token", token);
  }, [token, setValue]);
  const valid = tokenSchema.safeParse({ token }).success;
  return (
    <>
      <FormHeading title="reset" hint="resetHint" />
      {ready && !valid ? (
        <Feedback code="invalidToken" />
      ) : (
        <form
          className="space-y-5"
          noValidate
          onSubmit={handleSubmit(async (data) => {
            setResult({ code: "", ok: false });
            const response = await postAuth("reset-password", data);
            setResult(response);
            if (response.ok) {
              resetField("password");
              resetField("confirmPassword");
            }
          })}
        >
          <input type="hidden" {...register("token")} />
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
          {!result.ok && <SubmitButton busy={isSubmitting || !ready} label="reset" />}
        </form>
      )}
      <BackLogin />
    </>
  );
}

export function VerifyEmailForm() {
  const { token, ready } = useFragmentToken();
  const [result, setResult] = useState({ code: "", ok: false });
  const [busy, setBusy] = useState(false);
  const valid = tokenSchema.safeParse({ token }).success;
  return (
    <>
      <FormHeading title="verify" hint="verifyHint" />
      {ready && !valid ? (
        <Feedback code="invalidToken" />
      ) : (
        <form
          className="space-y-5"
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            setResult(await postAuth("verify-email", { token }));
            setBusy(false);
          }}
        >
          <Feedback code={result.code} success={result.ok} />
          {!result.ok && <SubmitButton busy={busy || !ready} label="verify" />}
        </form>
      )}
      <BackLogin />
    </>
  );
}

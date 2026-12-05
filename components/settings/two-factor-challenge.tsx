"use client";
import { useState } from "react";
import { useLanguage, LanguageToggle } from "@/components/auth/language";
import { signOut } from "next-auth/react";
export function TwoFactorChallenge() {
  const { language } = useLanguage(),
    my = language === "my";
  const [code, setCode] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  return (
    <main className="mx-auto max-w-md space-y-5 px-5 py-16">
      <LanguageToggle />
      <h1 className="text-2xl font-bold">
        {my ? "2FA အတည်ပြုရန်" : "Verify two-factor authentication"}
      </h1>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(false);
          try {
            const r = await fetch("/api/auth/two-factor", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ code }),
            });
            if (!r.ok) throw new Error();
            await fetch("/api/auth/session", { cache: "no-store" });
            window.location.assign(new URL("/dashboard", window.location.origin).href);
          } catch {
            setError(true);
            setBusy(false);
          }
        }}
      >
        <label className="block">
          {my ? "Authenticator သို့မဟုတ် recovery ကုဒ်" : "Authenticator or recovery code"}
          <input
            required
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            maxLength={64}
            className="mt-control mt-2"
          />
        </label>
        {error && (
          <p role="alert" className="text-red-600">
            {my
              ? "ကုဒ်ကို စစ်ပြီး ပြန်ကြိုးစားပါ။ အကြိမ်များပါက ၁၅ မိနစ်စောင့်ပါ။"
              : "Check your code and try again. Too many attempts? Wait 15 minutes."}
          </p>
        )}
        <button disabled={busy} className="rounded-xl bg-emerald-800 px-5 py-3 text-white">
          {my ? "အတည်ပြုရန်" : "Verify"}
        </button>
      </form>
      <button onClick={() => signOut({ redirectTo: "/login" })} className="underline">
        {my ? "အကောင့်ထွက်ရန်" : "Sign out"}
      </button>
    </main>
  );
}

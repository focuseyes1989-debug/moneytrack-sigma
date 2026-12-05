"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/components/auth/language";
export function EmailChangeConfirmation() {
  const { language } = useLanguage(),
    my = language === "my";
  const [token, setToken] = useState(""),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    setToken(new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "");
    history.replaceState(null, "", window.location.pathname);
  }, []);
  return (
    <main className="mx-auto max-w-md space-y-5 px-5 py-16">
      <h1 className="text-2xl font-bold">
        {my ? "အီးမေးလ်အသစ် အတည်ပြုရန်" : "Confirm your new email"}
      </h1>
      <button
        disabled={!token || busy}
        className="rounded-xl bg-emerald-800 px-5 py-3 text-white disabled:opacity-50"
        onClick={async () => {
          setBusy(true);
          try {
            const r = await fetch("/api/settings/email/confirm", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ token }),
            });
            if (!r.ok) throw new Error();
            setStatus(
              my
                ? "အတည်ပြုပြီးပါပြီ။ အီးမေးလ်အသစ်ဖြင့် ဝင်ပါ။"
                : "Email updated. Sign in with your new email.",
            );
            setToken("");
          } catch {
            setStatus(
              my
                ? "လင့်ခ်မမှန်ကန်ပါ သို့မဟုတ် သက်တမ်းကုန်နေပါသည်။"
                : "The link is invalid, expired or the email is unavailable.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {my ? "အတည်ပြုရန်" : "Confirm email"}
      </button>
      <p role="status">{status}</p>
      <Link href="/login" className="block underline">
        {my ? "အကောင့်ဝင်ရန်" : "Sign in"}
      </Link>
    </main>
  );
}

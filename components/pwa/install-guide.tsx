"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useInstall } from "./install-provider";

export function InstallGuide() {
  const { available, installed, install } = useInstall();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <main className="mx-auto max-w-xl space-y-7 px-5 py-10 leading-relaxed sm:py-16">
      <Link href="/dashboard" className="text-sm underline">
        MoneyTrack သို့ / Back to MoneyTrack
      </Link>
      <div className="flex items-center gap-4">
        <Image
          src="/icons/icon-192.png"
          width={76}
          height={76}
          alt="MoneyTrack app icon"
          className="rounded-2xl"
          priority
        />
        <div>
          <p className="text-sm text-muted-foreground">MoneyTrack</p>
          <h1 className="text-2xl font-bold">ဖုန်းတွင် App ထည့်ရန်</h1>
          <p>Add to your Home Screen</p>
        </div>
      </div>
      <p>Home Screen မှ icon ကိုနှိပ်ပြီး MoneyTrack ကို app ပုံစံဖြင့် ဖွင့်နိုင်ပါသည်။</p>
      {installed ? (
        <p role="status" className="rounded-2xl bg-emerald-50 p-4 text-emerald-900">
          App ပုံစံဖြင့် ဖွင့်ထားပြီးပါပြီ။ / You are using the installed app.
        </p>
      ) : available ? (
        <button
          className="mt-button w-full"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setFailed(false);
            try {
              await install();
            } catch {
              setFailed(true);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "ခဏစောင့်ပါ / Please wait…" : "App ထည့်ရန် / Install MoneyTrack"}
        </button>
      ) : (
        <p className="rounded-2xl border border-border p-4">
          သင့် browser ၏ menu မှ အောက်ပါအတိုင်း ထည့်နိုင်ပါသည်။ / Use your browser menu below if no
          install button appears.
        </p>
      )}
      {failed && (
        <p role="alert">
          Install မဖြစ်ပါက browser menu နည်းလမ်းကို သုံးပါ။ / Try the browser menu instructions
          below.
        </p>
      )}
      <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-lg font-semibold">Android · Chrome</h2>
        <ol className="list-decimal space-y-2 pl-5">
          <li>MoneyTrack ကို Chrome ဖြင့် ဖွင့်ပါ။ / Open MoneyTrack in Chrome.</li>
          <li>
            ⋮ menu → <strong>Add to Home screen</strong> သို့မဟုတ် <strong>Install app</strong>{" "}
            ရွေးပါ။
          </li>
          <li>
            <strong>Install / Add</strong> ကို နှိပ်ပါ။
          </li>
        </ol>
      </section>
      <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-lg font-semibold">iPhone · Safari</h2>
        <ol className="list-decimal space-y-2 pl-5">
          <li>MoneyTrack ကို Safari ဖြင့် ဖွင့်ပါ။ / Open MoneyTrack in Safari.</li>
          <li>
            <strong>Share</strong> → <strong>Add to Home Screen</strong> ရွေးပါ။
          </li>
          <li>
            ပေါ်လာပါက <strong>Open as Web App</strong> ဖွင့်ပြီး <strong>Add</strong> ကို နှိပ်ပါ။
          </li>
        </ol>
      </section>
      <p className="text-sm text-muted-foreground">
        အကောင့်ဝင်ခြင်းနှင့် ငွေစာရင်းသိမ်းခြင်းအတွက် အင်တာနက်လိုပါသည်။ Google login ကို system
        browser တွင် ပြီးအောင်လုပ်ရနိုင်ပါသည်။ / An internet connection is required. Google sign-in
        may open your system browser.
      </p>
      <Link href="/login" className="mt-button block text-center">
        အကောင့်ဝင်ရန် / Sign in
      </Link>
    </main>
  );
}

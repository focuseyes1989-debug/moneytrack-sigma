import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy policy",
  alternates: { canonical: "/privacy" },
  robots: { index: true, follow: true },
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-6 py-16 leading-relaxed">
      <Link href="/about" className="underline">
        MoneyTrack
      </Link>
      <h1 className="text-3xl font-bold">Privacy policy / ကိုယ်ရေးအချက်အလက်</h1>
      <p>
        Updated November 30, 2026. MoneyTrack is operated by the owner of focuseyes1989@gmail.com.
      </p>
      <h2 className="text-xl font-semibold">Information used</h2>
      <p>
        Google sign-in supplies your name, email address, profile image and account identifier. We
        use these to create and secure your MoneyTrack account. We request only basic identity
        permissions (openid, email and profile), not access to Gmail messages or Google Drive files.
        Authentication tokens and secure session cookies support sign-in.
      </p>
      <p>
        We store the accounts, categories, transactions, notes, budgets, recurring rules,
        preferences and files you enter so you can track your finances. Your records are associated
        with your account. Security records include session/device information and rate-limit
        counters.
      </p>
      <h2 className="text-xl font-semibold">Service providers</h2>
      <p>
        Vercel hosts the application and private file storage; Neon hosts the PostgreSQL database.
        Google authenticates Google users. Resend delivers supported account and optional
        notification emails. The current test sender delivers only to the operator; other Google
        users should use Google sign-in and in-app notifications. Providers process information
        needed to operate these services. Hosting logs and backups may retain information under
        provider settings.
      </p>
      <h2 className="text-xl font-semibold">Your controls</h2>
      <p>
        Use Settings to review preferences, export your data, manage active sessions or delete your
        account and its database records. Deleting a transaction hides it from normal lists and
        totals; it remains in your data export until your account is deleted. Account deletion does
        not revoke Google consent; you can revoke that separately in your Google Account
        connections.
      </p>
      <h2 className="text-xl font-semibold">Contact</h2>
      <p>
        Questions or deletion requests:{" "}
        <a className="underline" href="mailto:focuseyes1989@gmail.com">
          focuseyes1989@gmail.com
        </a>
        .
      </p>
      <p lang="my">
        Google မှ အမည်၊ အီးမေးလ်နှင့် ပရိုဖိုင်အချက်အလက်ကို အကောင့်ဝင်ရန် အသုံးပြုပါသည်။ Gmail
        စာများနှင့် Drive ဖိုင်များကို မတောင်းပါ။ သင်ထည့်ထားသော ငွေကြေးမှတ်တမ်းများကို
        ဝန်ဆောင်မှုပေးရန် သိမ်းဆည်းပါသည်။ Settings မှ data export နှင့် account ဖျက်ခြင်းကို
        ဆောင်ရွက်နိုင်ပြီး မေးမြန်းရန် အထက်ပါ အီးမေးလ်ကို ဆက်သွယ်နိုင်ပါသည်။
      </p>
    </main>
  );
}

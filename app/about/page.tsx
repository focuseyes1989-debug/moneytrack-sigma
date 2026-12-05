import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Personal income and expense tracker",
  description:
    "MoneyTrack helps you track income, expenses, recurring payments and budgets in Burmese and English, with MMK, USD and THB support.",
  alternates: { canonical: "/about" },
  robots: { index: process.env.VERCEL_ENV !== "preview", follow: true },
};

export default function About() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6 py-16">
      <p className="font-semibold text-emerald-700 dark:text-emerald-400">MoneyTrack</p>
      <h1 className="text-3xl font-bold leading-relaxed">
        နေ့စဉ် ဝင်ငွေနှင့် အသုံးစရိတ်ကို စီမံပါ
      </h1>
      <p className="text-lg">Track income, expenses and budgets in one place.</p>
      <p>MMK · USD · THB / မြန်မာ · English</p>
      <p>
        Keep track of daily transactions, plan category budgets, and review reports and recurring
        payments.
      </p>
      <div className="flex gap-6">
        <Link className="underline underline-offset-4" href="/privacy">
          Privacy
        </Link>
        <Link className="underline underline-offset-4" href="/register">
          အကောင့်ဖွင့်ရန် / Get started
        </Link>
        <Link className="underline underline-offset-4" href="/login">
          ဝင်ရန် / Sign in
        </Link>
      </div>
    </main>
  );
}

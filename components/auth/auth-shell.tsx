"use client";
import { LanguageProvider, LanguageToggle, useLanguage } from "./language";

function Shell({ children }: { children: React.ReactNode }) {
  const { t, language } = useLanguage();
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 sm:px-8">
        <a href="/login" className="flex items-center gap-2 text-xl font-bold tracking-tight">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground">
            M
          </span>
          MoneyTrack
        </a>
        <div className="flex items-center gap-3">
          <a href="/install" className="text-sm underline">
            {language === "my" ? "App ထည့်ရန်" : "Install app"}
          </a>
          <LanguageToggle />
        </div>
      </header>
      <main className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-12 pt-5 sm:px-8 lg:min-h-[78vh] lg:grid-cols-2 lg:gap-20">
        <section className="hidden lg:block">
          <span className="text-sm font-semibold uppercase tracking-[0.2em] text-income-text">
            MMK · USD · THB
          </span>
          <h1 className="mt-6 max-w-lg text-4xl font-semibold leading-relaxed tracking-tight">
            {t("welcome")}
          </h1>
          <p className="mt-5 max-w-md text-lg leading-loose text-muted-foreground">{t("intro")}</p>
          <div className="mt-10 flex gap-2" aria-hidden="true">
            <span className="h-2 w-16 rounded bg-emerald-700" />
            <span className="h-2 w-8 rounded bg-emerald-200" />
            <span className="h-2 w-4 rounded bg-emerald-100" />
          </div>
        </section>
        <section className="w-full rounded-3xl border border-border bg-card p-6 text-card-foreground shadow-card sm:p-10">
          {children}
        </section>
      </main>
    </div>
  );
}
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <Shell>{children}</Shell>
    </LanguageProvider>
  );
}

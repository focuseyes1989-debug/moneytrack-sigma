"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useSettingsText } from "./ui";
const tabs = [
  ["/settings", "Profile", "ကိုယ်ရေးအချက်အလက်"],
  ["/settings/preferences", "Preferences", "နှစ်သက်ရာ ဆက်တင်"],
  ["/settings/accounts", "Accounts", "ငွေစာရင်းအကောင့်များ"],
  ["/settings/notifications", "Notifications", "အသိပေးချက်များ"],
  ["/settings/data", "Data", "အချက်အလက်များ"],
  ["/settings/security", "Security", "လုံခြုံရေး"],
  ["/settings/recurring", "Recurring", "ပုံမှန်ငွေစာရင်းများ"],
];
export function SettingsNavigation({ children }: { children: React.ReactNode }) {
  const pathname = usePathname(),
    t = useSettingsText();
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = navRef.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !active) return;
    const revealActive = () => {
      if (window.innerWidth >= 1280) return;
      nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
    };
    revealActive();
    const observer = new ResizeObserver(revealActive);
    observer.observe(nav);
    observer.observe(active);
    return () => observer.disconnect();
  }, [pathname]);
  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">{t("Settings", "ဆက်တင်များ")}</h1>
        <p className="mt-2 text-sm text-slate-500">
          {t(
            "Manage your profile, money and security.",
            "ကိုယ်ရေးအချက်အလက်၊ ငွေစာရင်းနှင့် လုံခြုံရေးကို စီမံပါ။",
          )}
        </p>
      </div>
      <div className="grid min-w-0 gap-6 xl:grid-cols-[210px_minmax(0,1fr)]">
        <nav
          ref={navRef}
          aria-label={t("Settings sections", "ဆက်တင်အပိုင်းများ")}
          className="mobile-scrollbar relative flex min-w-0 gap-1 overflow-x-auto whitespace-nowrap rounded-2xl bg-slate-200/50 p-1 dark:bg-slate-900 xl:sticky xl:top-40 xl:block xl:self-start xl:space-y-1 xl:overflow-visible xl:whitespace-normal xl:rounded-none xl:bg-transparent xl:p-0 xl:dark:bg-transparent"
        >
          {tabs.map(([href, en, my]) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              className={`block min-h-11 shrink-0 rounded-xl px-4 py-3 text-sm xl:break-words ${pathname === href ? "bg-emerald-800 text-white" : "text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"}`}
            >
              {t(en, my)}
            </Link>
          ))}
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </>
  );
}

"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import Link from "next/link";
import { useLanguage } from "@/components/auth/language";
type Item = {
  id: string;
  title: string;
  titleMy: string;
  body: string;
  bodyMy: string;
  href: string;
  readAt: string | null;
  createdAt: string;
};
export function NotificationBell() {
  const { language } = useLanguage(),
    my = language === "my";
  const [open, setOpen] = useState(false),
    [items, setItems] = useState<Item[]>([]),
    [unread, setUnread] = useState(0),
    [error, setError] = useState(false);
  const ref = useRef<HTMLDivElement>(null),
    button = useRef<HTMLButtonElement>(null);
  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setItems(data.items);
      setUnread(data.unread);
      setError(false);
    } catch {
      setError(true);
    }
  }, []);
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 60000);
    const focus = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener("visibilitychange", focus);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", focus);
    };
  }, [refresh]);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("mousedown", click);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", click);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  async function read(id?: string) {
    try {
      const r = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(id ? { id } : { all: true }),
      });
      if (!r.ok) throw new Error();
      await refresh();
    } catch {
      setError(true);
    }
  }
  return (
    <div ref={ref} className="relative">
      <button
        ref={button}
        type="button"
        aria-label={`${my ? "အသိပေးချက်များ" : "Notifications"} (${unread})`}
        aria-expanded={open}
        aria-controls="notification-panel"
        onClick={() => {
          setOpen(!open);
          if (!open) void refresh();
        }}
        className="relative flex size-11 items-center justify-center rounded-full hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
      >
        <Bell size={18} aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 rounded-full bg-rose-600 px-1 text-[10px] text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open && (
        <section
          id="notification-panel"
          aria-label={my ? "အသိပေးချက်များ" : "Notifications"}
          className="fixed left-4 right-4 top-24 z-40 max-h-[75vh] overflow-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900 sm:absolute sm:left-auto sm:right-0 sm:top-12 sm:w-96"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">{my ? "အသိပေးချက်များ" : "Notifications"}</h2>
            <button
              onClick={() => read()}
              className="text-xs text-emerald-700 dark:text-emerald-400"
            >
              {my ? "အားလုံး ဖတ်ပြီး" : "Mark all read"}
            </button>
          </div>
          {error && (
            <p role="alert" className="py-3 text-sm text-red-600">
              {my ? "ရယူ၍မရပါ။ ပြန်ကြိုးစားပါ။" : "Could not load notifications. Try again."}
              <button onClick={() => refresh()} className="ml-2 underline">
                {my ? "ပြန်စမ်းရန်" : "Retry"}
              </button>
            </p>
          )}
          {!items.length && !error && (
            <p className="py-6 text-sm text-slate-500">
              {my ? "အသိပေးချက် မရှိသေးပါ။" : "You are all caught up."}
            </p>
          )}
          <ul className="my-3 divide-y divide-slate-100 dark:divide-slate-800">
            {items.map((item) => (
              <li
                key={item.id}
                className={`py-3 ${!item.readAt ? "border-l-2 border-emerald-600 pl-3" : ""}`}
              >
                <Link
                  onClick={() => {
                    void read(item.id);
                    setOpen(false);
                  }}
                  href={
                    item.href.startsWith("/") && !item.href.startsWith("//")
                      ? item.href
                      : "/dashboard"
                  }
                  className="block"
                >
                  <p className="text-sm font-medium">{my ? item.titleMy : item.title}</p>
                  <p className="mt-1 break-words text-xs leading-relaxed text-slate-500">
                    {my ? item.bodyMy : item.body}
                  </p>
                  <time className="mt-1 block text-xs text-slate-400" dateTime={item.createdAt}>
                    {new Date(item.createdAt).toLocaleDateString(
                      language === "my" ? "my-MM" : "en-US",
                    )}
                  </time>
                </Link>
                {!item.readAt && (
                  <button onClick={() => read(item.id)} className="mt-2 text-xs underline">
                    {my ? "ဖတ်ပြီး" : "Mark read"}
                  </button>
                )}
              </li>
            ))}
          </ul>
          <Link
            href="/settings/notifications"
            onClick={() => setOpen(false)}
            className="text-sm text-emerald-700 dark:text-emerald-400"
          >
            {my ? "အသိပေးချက် ဆက်တင်များ" : "Notification settings"}
          </Link>
        </section>
      )}
    </div>
  );
}

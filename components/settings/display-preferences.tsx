"use client";
import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useTheme } from "next-themes";
import { formatInTimeZone } from "date-fns-tz";
import { useLanguage } from "@/components/auth/language";
import type { ProfileData } from "./profile-tab";
type Display = Pick<ProfileData, "dateFormat" | "firstDayOfWeek" | "timeZone">;
const defaults: Display = {
  dateFormat: "yyyy-MM-dd",
  firstDayOfWeek: 1,
  timeZone: "Asia/Yangon",
};
const Context = createContext({ ...defaults, apply: (_v: ProfileData) => {} });
export function DisplayPreferencesProvider({ children }: { children: React.ReactNode }) {
  const [value, setValue] = useState(defaults),
    { setTheme } = useTheme(),
    { setLanguage } = useLanguage();
  const apply = useCallback(
    (v: ProfileData) => {
      setValue({
        dateFormat: v.dateFormat,
        firstDayOfWeek: v.firstDayOfWeek,
        timeZone: v.timeZone,
      });
      setTheme(v.theme.toLowerCase());
      setLanguage(v.language);
    },
    [setTheme, setLanguage],
  );
  useEffect(() => {
    let live = true;
    fetch("/api/settings/preferences", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((v) => {
        if (live && v) apply(v);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [apply]);
  return <Context.Provider value={{ ...value, apply }}>{children}</Context.Provider>;
}
export function useDisplayPreferences() {
  const ctx = useContext(Context);
  return {
    ...ctx,
    date: (value: string | Date, timeZone = ctx.timeZone) =>
      formatInTimeZone(
        typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
          ? `${value}T12:00:00Z`
          : value,
        typeof value === "string" && value.length === 10 ? "UTC" : timeZone,
        ctx.dateFormat,
      ),
  };
}

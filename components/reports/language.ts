"use client";
import { useLanguage } from "@/components/auth/language";
import { reportLabels } from "@/lib/reports/labels";
export function useReportLanguage() {
  const { language } = useLanguage();
  return { language, t: reportLabels(language) };
}

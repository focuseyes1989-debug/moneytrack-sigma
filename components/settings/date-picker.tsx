"use client";
import { useLanguage } from "@/components/auth/language";
import { DatePicker } from "@/components/ui/date-picker";
import { useDisplayPreferences } from "./display-preferences";
export function PreferenceDatePicker({
  id,
  value,
  onChange,
  max,
  disabled,
  className,
  invalid,
  errorId,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  max?: string;
  disabled?: boolean;
  className?: string;
  invalid?: boolean;
  errorId?: string;
}) {
  const display = useDisplayPreferences(),
    { language } = useLanguage();
  return (
    <DatePicker
      id={id}
      value={value}
      onChange={onChange}
      min="1900-01-01"
      max={max}
      disabled={disabled}
      className={className}
      invalid={invalid}
      errorId={errorId}
      label={language === "my" ? "ငွေစာရင်း ရက်စွဲ" : "Transaction date"}
      showLabel={false}
      language={language}
      dateFormat={display.dateFormat}
      firstDayOfWeek={display.firstDayOfWeek}
    />
  );
}

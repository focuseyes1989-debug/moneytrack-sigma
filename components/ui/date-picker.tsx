"use client";
import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { formatInTimeZone } from "date-fns-tz";
import { Calendar } from "./calendar";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { Input } from "./input";
import { Button } from "./button";
import { Label } from "./label";
import { cn } from "@/lib/utils";
export type DatePickerProps = {
  id: string;
  name?: string;
  label: string;
  value: string;
  onChange: (date: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  language?: "en" | "my";
  firstDayOfWeek?: 0 | 1;
  dateFormat?: "yyyy-MM-dd" | "dd/MM/yyyy" | "MM/dd/yyyy";
  error?: string;
  errorId?: string;
  invalid?: boolean;
  className?: string;
  showLabel?: boolean;
};
function calendarDate(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const d = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value ? d : undefined;
}
export function DatePicker({
  id,
  name,
  label,
  value,
  onChange,
  min,
  max,
  disabled,
  language = "en",
  firstDayOfWeek = 1,
  dateFormat = "yyyy-MM-dd",
  error,
  errorId,
  invalid,
  className,
  showLabel = true,
}: DatePickerProps) {
  const [open, setOpen] = useState(false),
    selected = calendarDate(value),
    helpId = `${id}-format`,
    validationId = errorId ?? `${id}-error`;
  return (
    <div className="space-y-1.5">
      {showLabel && <Label htmlFor={id}>{label}</Label>}
      <div className="flex gap-2">
        <Input
          id={id}
          name={name}
          type="date"
          min={min}
          max={max}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className={cn("min-w-0", className)}
          aria-invalid={invalid || !!error}
          aria-describedby={`${helpId}${error || (invalid && errorId) ? ` ${validationId}` : ""}`}
        />
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              disabled={disabled}
              aria-label={`${label} — ${language === "my" ? "ပြက္ခဒိန် ဖွင့်ရန်" : "Open calendar"}`}
            >
              <CalendarDays aria-hidden="true" />
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-auto max-w-[calc(100vw-1rem)] p-0"
            aria-label={label}
          >
            <Calendar
              mode="single"
              timeZone="UTC"
              selected={selected}
              defaultMonth={selected}
              autoFocus
              language={language}
              weekStartsOn={firstDayOfWeek}
              disabled={[
                ...(calendarDate(min) ? [{ before: calendarDate(min)! }] : []),
                ...(calendarDate(max) ? [{ after: calendarDate(max)! }] : []),
              ]}
              onSelect={(date) => {
                if (date) {
                  onChange(formatInTimeZone(date, "UTC", "yyyy-MM-dd"));
                  setOpen(false);
                }
              }}
            />
          </PopoverContent>
        </Popover>
      </div>
      <p id={helpId} className="text-xs text-muted-foreground">
        {selected ? formatInTimeZone(selected, "UTC", dateFormat) : dateFormat.toUpperCase()}
      </p>
      {error && (
        <p id={validationId} role="alert" className="text-sm text-expense-text">
          {error}
        </p>
      )}
    </div>
  );
}

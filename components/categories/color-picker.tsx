"use client";
import { Check } from "lucide-react";
import { categoryColors } from "@/lib/categories/icon-options";
import { useCategoryLanguage } from "./messages";
export function iconForeground(color: string): string {
  if (!/^#[a-f0-9]{6}$/i.test(color)) return "#ffffff";
  const rgb = [1, 3, 5]
    .map((offset) => parseInt(color.slice(offset, offset + 2), 16) / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] > 0.179 ? "#111827" : "#ffffff";
}
export function ColorPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useCategoryLanguage();
  return (
    <div>
      <div role="group" aria-label={t("palette")} className="flex flex-wrap gap-2">
        {categoryColors.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={color}
            aria-pressed={value.toUpperCase() === color}
            onClick={() => onChange(color)}
            style={{ backgroundColor: color, color: iconForeground(color) }}
            className="grid h-8 w-8 place-items-center rounded-full border border-black/10 ring-offset-2 focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            {value.toUpperCase() === color && <Check size={16} aria-hidden="true" />}
          </button>
        ))}
      </div>
      <div className="mt-4 flex items-center gap-3">
        <input
          type="color"
          aria-label={t("customColor")}
          value={/^#[a-f0-9]{6}$/i.test(value) ? value : "#059669"}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          className="h-10 w-12 cursor-pointer rounded-lg border border-slate-300 bg-transparent p-1 dark:border-slate-700"
        />
        <label className="flex-1 text-xs">
          {t("hexColor")}
          <input
            value={value}
            onChange={(event) => onChange(event.target.value)}
            spellCheck={false}
            maxLength={7}
            className="ml-3 w-28 rounded-lg border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
          />
        </label>
      </div>
    </div>
  );
}

"use client";
import { ComboBox } from "@/components/ui/combo-box";
import { useId, useState } from "react";
import type { TransactionOptions } from "@/lib/queries/transactions";
import { useTransactionLanguage } from "./messages";
import { filterInputClass } from "./ui";

export function CategoryFilter({
  categories,
  initialValue,
  onChange,
}: {
  categories: TransactionOptions["categories"];
  initialValue: string;
  onChange: (value: string) => void;
}) {
  const { t, language } = useTransactionLanguage();
  const my = language === "my";
  const id = useId();
  const [value, setValue] = useState(initialValue);
  const selected = categories.find((category) => category.id === value);
  const groupId = selected?.parentId ?? value;
  const roots = categories.filter((category) => !category.parentId);
  const children = categories.filter((category) => category.parentId === groupId);
  const name = (category: (typeof categories)[number]) =>
    my
      ? category.shortNameMy || category.shortName || category.nameMy || category.name
      : category.shortName || category.name;
  return (
    <>
      <input type="hidden" hidden name="category" value={value} />
      <div className="min-w-0">
        <label
          htmlFor={`${id}-group`}
          className="block text-xs font-medium text-slate-600 dark:text-slate-400"
        >
          {my ? "အမျိုးအစား / Group" : "Category / Group"}
        </label>
        <ComboBox
          id={`${id}-group`}
          aria-label={t("category")}
          value={groupId}
          onChange={(event) => {
            event.stopPropagation();
            setValue(event.target.value);
            onChange(event.target.value);
          }}
          className={filterInputClass}
        >
          <option value="">{my ? "Group အားလုံး" : "All groups"}</option>
          {groupId && !roots.some((root) => root.id === groupId) && (
            <option value={groupId} disabled>
              {my ? "မရရှိနိုင်သော Group" : "Unavailable group"}
            </option>
          )}
          {(["INCOME", "EXPENSE"] as const).map((type) => (
            <optgroup key={type} label={t(type === "INCOME" ? "income" : "expense")}>
              {roots
                .filter((category) => category.type === type)
                .map((category) => (
                  <option key={category.id} value={category.id}>
                    {name(category)}
                  </option>
                ))}
            </optgroup>
          ))}
        </ComboBox>
      </div>
      {children.length > 0 && (
        <div className="min-w-0">
          <label
            htmlFor={`${id}-child`}
            className="block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            {my ? "အုပ်စုခွဲ" : "Subcategory"}
          </label>
          <ComboBox
            id={`${id}-child`}
            value={selected?.parentId ? value : groupId}
            onChange={(event) => {
              event.stopPropagation();
              setValue(event.target.value);
              onChange(event.target.value);
            }}
            disabled={!groupId || children.length === 0}
            className={filterInputClass}
          >
            <option value={groupId}>
              {my ? "Group နှင့် အုပ်စုခွဲအားလုံး" : "Group + all subcategories"}
            </option>
            {children.map((category) => (
              <option key={category.id} value={category.id}>
                {name(category)}
              </option>
            ))}
          </ComboBox>
        </div>
      )}
    </>
  );
}

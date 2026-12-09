"use client";
import { ComboBox } from "@/components/ui/combo-box";
import { useId } from "react";
import { useLanguage } from "@/components/auth/language";
import { categoryEmoji } from "@/components/transactions/ui";

type Option = {
  id: string;
  parentId?: string | null;
  name: string;
  nameMy: string;
  shortName?: string;
  shortNameMy?: string;
  icon: string | null;
  type: "INCOME" | "EXPENSE";
};
export function TransactionCategoryPicker({
  categories,
  kind,
  value,
  onChange,
  className,
  disabled = false,
  invalid = false,
  describedBy,
}: {
  categories: Option[];
  kind: "INCOME" | "EXPENSE" | "TRANSFER";
  value: string;
  onChange: (value: string) => void;
  className: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
}) {
  const { language } = useLanguage();
  const my = language === "my";
  const id = useId();
  const available = categories.filter((category) => category.type === kind);
  const selected = available.find((category) => category.id === value);
  const groupId = selected?.parentId ?? selected?.id ?? value;
  const roots = available.filter((category) => !category.parentId);
  const children = available.filter((category) => category.parentId === groupId);
  const label = (category: Option) => {
    const icon =
      categoryEmoji[category.icon ?? ""] ??
      (category.icon && !/^[a-z0-9-]+$/.test(category.icon) ? category.icon : "•");
    return `${icon} ${my ? category.shortNameMy || category.shortName || category.nameMy || category.name : category.shortName || category.name}`;
  };
  return (
    <div className="min-w-0 space-y-4">
      <input type="hidden" hidden name="categoryId" value={value} />
      <div>
        <label htmlFor={`${id}-group`} className="block text-sm font-medium">
          {my ? "အမျိုးအစား / Group" : "Category / Group"}
        </label>
        <ComboBox
          id={`${id}-group`}
          aria-label={my ? "အမျိုးအစား" : "Category"}
          value={groupId}
          onChange={(event) => onChange(event.target.value)}
          required
          disabled={disabled}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className={className}
        >
          <option value="">{my ? "Group အရင်ရွေးပါ" : "Choose a category / group"}</option>
          {value && !selected && (
            <option value={value} disabled>
              {my ? "သိမ်းထားသော အမျိုးအစား" : "Archived category"}
            </option>
          )}
          {selected && groupId && !roots.some((root) => root.id === groupId) && (
            <option value={groupId} disabled>
              {my ? "သိမ်းထားသော Group" : "Archived group"}
            </option>
          )}
          {roots.map((category) => (
            <option key={category.id} value={category.id}>
              {label(category)}
            </option>
          ))}
        </ComboBox>
      </div>
      {children.length > 0 && (
        <div>
          <label htmlFor={`${id}-child`} className="block text-sm font-medium">
            {my ? "အုပ်စုခွဲ" : "Subcategory"}
          </label>
          <ComboBox
            id={`${id}-child`}
            value={selected?.parentId ? selected.id : groupId}
            onChange={(event) => onChange(event.target.value)}
            disabled={disabled}
            className={className}
          >
            <option value={groupId}>
              {my ? "အုပ်စုခွဲ မရွေးဘဲ Group ကိုသုံးမည်" : "Use group directly (no subcategory)"}
            </option>
            {children.map((category) => (
              <option key={category.id} value={category.id}>
                {label(category)}
              </option>
            ))}
          </ComboBox>
        </div>
      )}
    </div>
  );
}

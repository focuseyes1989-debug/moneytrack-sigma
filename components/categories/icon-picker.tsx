"use client";
import { ComboBox } from "@/components/ui/combo-box";
import { useState } from "react";
import { Search } from "lucide-react";
import { iconChoices, iconCollections } from "@/lib/categories/icon-options";
import { useCategoryLanguage } from "./messages";
import { CategoryGlyph } from "./category-glyph";
export function IconPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t, language } = useCategoryLanguage();
  const [query, setQuery] = useState("");
  const [collection, setCollection] = useState("all");
  const options = iconChoices.filter(
    (choice) =>
      choice
        .join(" ")
        .normalize("NFKC")
        .toLowerCase()
        .includes(query.trim().normalize("NFKC").toLowerCase()) &&
      (collection === "all" ||
        (collection === "emoji"
          ? !/^[a-z0-9-]+$/.test(choice[0])
          : iconCollections.find((group) => group.id === collection)?.ids.includes(choice[0]))),
  );
  return (
    <details className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <summary className="cursor-pointer text-sm">
        <span className="inline-flex items-center gap-2 align-middle">
          <CategoryGlyph value={value} />
          {t("chooseIcon")}
        </span>
      </summary>
      <label className="mt-4 block text-sm">
        {language === "my" ? "Icon အုပ်စု" : "Icon group"}
        <ComboBox
          aria-label={language === "my" ? "Icon အုပ်စု" : "Icon group"}
          value={collection}
          onChange={(event) => setCollection(event.target.value)}
          className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="all">{language === "my" ? "အားလုံး" : "All icons"}</option>
          {iconCollections.map((group) => (
            <option key={group.id} value={group.id}>
              {language === "my" ? group.nameMy : group.name}
            </option>
          ))}
          <option value="emoji">{language === "my" ? "အရောင်စုံ Emoji" : "Color emoji"}</option>
        </ComboBox>
      </label>
      <label className="relative mt-4 block">
        <Search size={15} className="absolute left-3 top-3.5 text-slate-400" aria-hidden="true" />
        <input
          type="search"
          aria-label={t("searchIcons")}
          placeholder={t("searchIcons")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-transparent py-3 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-emerald-600 dark:border-slate-700"
        />
      </label>
      <div
        role="group"
        aria-label={t("chooseIcon")}
        className="mt-3 grid max-h-56 grid-cols-4 gap-2 min-[384px]:grid-cols-5 overflow-y-auto p-1 sm:grid-cols-7"
      >
        {options.map(([id, english, burmese]) => (
          <button
            key={id}
            type="button"
            title={language === "my" ? burmese : english}
            aria-label={language === "my" ? burmese : english}
            aria-pressed={id === value}
            onClick={() => onChange(id)}
            className={`flex aspect-square min-h-11 min-w-11 items-center justify-center rounded-lg border ${id === value ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"}`}
          >
            <CategoryGlyph value={id} />
          </button>
        ))}
      </div>
      {options.length === 0 && (
        <p className="py-4 text-center text-xs leading-loose text-slate-500">{t("noIcons")}</p>
      )}
    </details>
  );
}

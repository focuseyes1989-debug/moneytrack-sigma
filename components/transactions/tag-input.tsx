"use client";
import { useState } from "react";
import { useTransactionLanguage } from "./messages";
import { inputClass, buttonClass } from "./ui";
export function TagInput({
  value,
  options,
  onChange,
}: {
  value: string[];
  options: string[];
  onChange: (tags: string[]) => void;
}) {
  const { t } = useTransactionLanguage();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const add = (raw: string) => {
    const name = raw.trim().toLowerCase();
    setError("");
    if (!name || value.includes(name)) return;
    if (name.length > 50) {
      setError("tagLength");
      return;
    }
    if (value.length >= 10) {
      setError("tagLimit");
      return;
    }
    onChange([...value, name]);
    setDraft("");
  };
  return (
    <div>
      <label htmlFor="tag-draft" className="block text-sm font-medium">
        {t("tags")}
      </label>
      <div className="flex items-end gap-2">
        <input
          id="tag-draft"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === ",") {
              event.preventDefault();
              add(draft);
            }
          }}
          placeholder={t("newTag")}
          maxLength={50}
          className={inputClass}
          list="tag-options"
        />
        <datalist id="tag-options">
          {options
            .filter((tag) => !value.includes(tag))
            .map((tag) => (
              <option key={tag} value={tag} />
            ))}
        </datalist>
        <button type="button" className={`${buttonClass} shrink-0`} onClick={() => add(draft)}>
          {t("addTag")}
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {value.map((tag) => (
          <button
            type="button"
            key={tag}
            aria-label={`${t("remove")}: ${tag}`}
            onClick={() => onChange(value.filter((item) => item !== tag))}
            className="rounded-full bg-emerald-50 px-3 py-1 text-xs leading-loose text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
          >
            {tag} ×
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs text-red-600">
          {t(error)}
        </p>
      )}
    </div>
  );
}

"use client";
import { ComboBox } from "@/components/ui/combo-box";
import { useEffect, useRef, useState } from "react";
import { useForm, type Path } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import { categorySchema, type CategoryInput } from "@/lib/categories/validation";
import type { z } from "zod";
import type { CategoryRecord, CategorySuggestion } from "@/lib/categories/types";
import { useCategoryLanguage } from "./messages";
import { IconPicker } from "./icon-picker";
import { ColorPicker, iconForeground } from "./color-picker";
import { CategoryGlyph } from "./category-glyph";
import { categoryRequest } from "./api";

const fieldClass =
  "mt-2 w-full rounded-xl border border-slate-300 bg-transparent px-3 py-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 dark:border-slate-700";
export function CategoryForm({
  category,
  suggestion,
  type,
  categories = [],
  parentId,
  onClose,
  onSaved,
}: {
  category?: CategoryRecord;
  suggestion?: CategorySuggestion;
  type: "INCOME" | "EXPENSE";
  categories?: CategoryRecord[];
  parentId?: string;
  onClose: () => void;
  onSaved: (code: string) => void;
}) {
  const { t, language } = useCategoryLanguage();
  const modal = useRef<HTMLDialogElement>(null);
  const [code, setCode] = useState("");
  const initial = category ?? suggestion;
  const {
    register,
    watch,
    setValue,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof categorySchema>, unknown, CategoryInput>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: initial?.name ?? "",
      nameMy: initial?.nameMy ?? "",
      type: initial?.type ?? type,
      icon: initial?.icon ?? "circle-dollar-sign",
      color: initial?.color ?? "#059669",
      version: category?.version,
      parentId: category?.parentId ?? parentId ?? "",
    },
  });
  const icon = watch("icon"),
    color = watch("color"),
    name = watch("name"),
    currentType = watch("type");
  useEffect(() => {
    const node = modal.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  const error = (key: keyof CategoryInput) =>
    errors[key]?.message ? (
      <p id={`${key}-error`} className="mt-2 text-xs leading-loose text-red-600 dark:text-red-400">
        {t(errors[key]?.message ?? "invalidInput")}
      </p>
    ) : null;
  return (
    <dialog
      ref={modal}
      onClose={() => {
        if (!modal.current?.open) onClose();
      }}
      onCancel={(event) => {
        if (isSubmitting) event.preventDefault();
      }}
      aria-labelledby="category-form-title"
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl backdrop:bg-slate-950/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:p-8"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 id="category-form-title" className="text-xl font-semibold leading-loose">
          {t(category ? "edit" : "add")}
        </h2>
        <button
          type="button"
          disabled={isSubmitting}
          aria-label={t("close")}
          onClick={() => modal.current?.close()}
          className="rounded-lg p-2 text-slate-500"
        >
          <X size={18} />
        </button>
      </div>
      <form
        className="mt-5"
        noValidate
        onSubmit={handleSubmit(async (data) => {
          setCode("");
          const result = await categoryRequest(
            category ? `/${category.id}` : "",
            category ? "PATCH" : "POST",
            data,
          );
          if (result.ok) onSaved(result.code);
          else {
            setCode(result.code);
            for (const [key, messages] of Object.entries(result.fields ?? {}))
              if (messages?.[0]) setError(key as Path<CategoryInput>, { message: messages[0] });
            if (result.code === "duplicateName") setError("name", { message: result.code });
          }
        })}
      >
        <fieldset disabled={isSubmitting} className="space-y-5">
          <div>
            <label htmlFor="category-parent" className="text-sm font-medium">
              {t("parent")}
            </label>
            <ComboBox
              id="category-parent"
              className={fieldClass}
              {...register("parentId")}
              disabled={!!category?.childCount}
            >
              <option value="">{t("noParent")}</option>
              {categories
                .filter(
                  (row) =>
                    !row.parentId &&
                    !row.isArchived &&
                    row.id !== category?.id &&
                    row.type === currentType,
                )
                .map((row) => (
                  <option key={row.id} value={row.id}>
                    {language === "my" ? row.nameMy : row.name}
                  </option>
                ))}
            </ComboBox>
            <p className="mt-2 text-xs leading-loose text-slate-500">{t("groupHint")}</p>
            {error("parentId")}
          </div>
          <div
            role="group"
            aria-label={t("type")}
            className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1.5 dark:bg-slate-950"
          >
            {(["EXPENSE", "INCOME"] as const).map((value) => (
              <button
                key={value}
                type="button"
                disabled={!!category?.referenceCount}
                aria-pressed={currentType === value}
                onClick={() => {
                  if (value !== currentType) setValue("parentId", "");
                  setValue("type", value);
                }}
                className={`rounded-lg px-3 py-3 text-sm font-medium disabled:cursor-not-allowed ${value === currentType ? "bg-white text-emerald-800 shadow-sm dark:bg-slate-800 dark:text-emerald-300" : "text-slate-500"}`}
              >
                {t(value === "INCOME" ? "income" : "expense")}
              </button>
            ))}
          </div>
          {!!category?.referenceCount && (
            <p className="text-xs leading-loose text-slate-500 dark:text-slate-400">
              {t("typeHint")}
            </p>
          )}
          <input type="hidden" {...register("type")} />
          <div>
            <label htmlFor="category-name" className="text-sm font-medium">
              {t("name")}
            </label>
            <input
              id="category-name"
              autoFocus
              maxLength={100}
              className={fieldClass}
              {...register("name")}
              aria-invalid={!!errors.name}
              aria-describedby="name-error"
            />
            <p className="mt-1 text-xs leading-loose text-slate-500">{t("nameHint")}</p>
            {error("name")}
          </div>
          <div>
            <label htmlFor="category-name-my" className="text-sm font-medium">
              {t("nameMy")}
            </label>
            <input
              id="category-name-my"
              maxLength={100}
              className={fieldClass}
              {...register("nameMy")}
              aria-invalid={!!errors.nameMy}
              aria-describedby="nameMy-error"
            />
            {error("nameMy")}
          </div>
          <div>
            <h3 className="mb-2 text-sm font-medium">{t("icon")}</h3>
            <IconPicker
              value={icon}
              onChange={(value) => setValue("icon", value, { shouldValidate: true })}
            />
            {error("icon")}
          </div>
          <div>
            <h3 className="mb-3 text-sm font-medium">{t("color")}</h3>
            <ColorPicker
              value={color}
              onChange={(value) => setValue("color", value, { shouldValidate: true })}
            />
            {error("color")}
          </div>
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-950">
            <span
              className="grid h-12 w-12 shrink-0 place-items-center rounded-xl"
              style={{
                backgroundColor: /^#[a-f0-9]{6}$/i.test(color) ? color : "#059669",
                color: iconForeground(color),
              }}
            >
              <CategoryGlyph value={icon} size={23} />
            </span>
            <div>
              <p className="text-xs text-slate-500">{t("preview")}</p>
              <p className="mt-1 text-sm font-semibold leading-loose">{name || t("name")}</p>
            </div>
          </div>
          {code && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 p-3 text-sm leading-loose text-red-800 dark:bg-red-950 dark:text-red-200"
            >
              {t(code)}
              {["conflict", "orderConflict"].includes(code) && (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="ml-2 underline"
                >
                  {t("reload")}
                </button>
              )}
            </p>
          )}
          <div className="flex gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
            <button
              type="button"
              onClick={() => modal.current?.close()}
              className="flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm dark:border-slate-700"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              className="flex-1 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              {t(isSubmitting ? "saving" : "save")}
            </button>
          </div>
        </fieldset>
      </form>
    </dialog>
  );
}

"use client";
import { formatCurrencyMoney as formatMoney } from "@/lib/currency-display";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  rectSortingStrategy,
  arrayMove,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Archive,
  ArchiveRestore,
  ChevronDown,
  ArrowDown,
  ArrowUp,
  GripVertical,
  LockKeyhole,
  Pencil,
  Plus,
  Sparkles,
  Search,
  X,
  Trash2,
} from "lucide-react";
import type { CategoryData, CategoryRecord, CategorySuggestion } from "@/lib/categories/types";

import { EmptyState, panelClass } from "@/components/dashboard/ui";
import { CategoryForm } from "./category-form";
import { CategoryGlyph } from "./category-glyph";
import { iconForeground } from "./color-picker";
import { useCategoryLanguage } from "./messages";
import { categoryRequest } from "./api";
import { categoryTreeOrder } from "@/lib/categories/hierarchy";

const subscribeToHydration = () => () => {};

type Operation = { row: CategoryRecord; kind: "delete" | "archive" | "restore" };
function ConfirmCategory({
  operation,
  busy,
  onClose,
  onConfirm,
}: {
  operation: Operation;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t } = useCategoryLanguage();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  const message =
    operation.kind === "restore"
      ? "confirmRestore"
      : operation.kind === "archive" || operation.row.referenceCount > 0
        ? "confirmArchive"
        : "confirmDelete";
  return (
    <dialog
      ref={ref}
      onClose={() => {
        if (!ref.current?.open) onClose();
      }}
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
      aria-labelledby="category-confirm-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-950/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
    >
      <h2 id="category-confirm-title" className="text-lg font-semibold leading-loose">
        {operation.row.name}
      </h2>
      <p className="mt-4 text-sm leading-loose">{t(message)}</p>
      {operation.kind === "delete" && operation.row.referenceCount > 0 && (
        <p className="mt-3 text-xs leading-loose text-slate-500">{t("archiveInstead")}</p>
      )}
      <div className="mt-6 flex justify-end gap-3">
        <button
          autoFocus
          type="button"
          disabled={busy}
          onClick={() => ref.current?.close()}
          className="rounded-xl border border-slate-300 px-4 py-3 text-sm dark:border-slate-700"
        >
          {t("cancel")}
        </button>
        <button
          disabled={busy}
          type="button"
          onClick={onConfirm}
          className={`rounded-xl px-4 py-3 text-sm text-white disabled:opacity-50 ${message === "confirmDelete" ? "bg-red-700" : "bg-emerald-800"}`}
        >
          {t(busy ? "saving" : "confirm")}
        </button>
      </div>
    </dialog>
  );
}
function CategoryCard({
  row,
  currency,
  busy,
  archived,
  first,
  last,
  onEdit,
  onOperation,
  onMove,
  onAddChild,
  hidden,
  expanded,
  childIds,
  onToggle,
  reorderDisabled = false,
  parentColor,
  children,
}: {
  row: CategoryRecord;
  currency: CategoryData["currency"];
  busy: boolean;
  archived: boolean;
  first: boolean;
  last: boolean;
  onEdit: () => void;
  onOperation: (operation: Operation) => void;
  onMove: (direction: -1 | 1) => void;
  onAddChild: () => void;
  hidden: boolean;
  expanded: boolean;
  childIds: string[];
  onToggle: () => void;
  reorderDisabled?: boolean;
  parentColor?: string | null;
  children?: React.ReactNode;
}) {
  const { t, language } = useCategoryLanguage();
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: row.id, disabled: busy || archived || hidden || reorderDisabled });
  const color = row.color && /^#[0-9a-f]{6}$/i.test(row.color) ? row.color : "#059669";
  return (
    <li
      ref={setNodeRef}
      id={`category-row-${row.id}`}
      hidden={hidden}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 10 : undefined,
        borderLeftColor: row.parentId
          ? parentColor && /^#[0-9a-f]{6}$/i.test(parentColor)
            ? parentColor
            : color
          : undefined,
      }}
      className={`${panelClass} relative min-w-0 list-none overflow-hidden ${row.parentId ? "border-l-2" : ""} ${isDragging ? "opacity-70 ring-2 ring-emerald-600" : ""}`}
    >
      <div className={`flex flex-col p-3 sm:px-4 ${row.parentId ? "h-full" : ""}`}>
        <div className="flex min-w-0 items-start gap-3">
          <span
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
            style={{ backgroundColor: color, color: iconForeground(color) }}
          >
            <CategoryGlyph value={row.icon} size={20} />
          </span>
          <div
            className={`grid min-w-0 flex-1 gap-2 ${row.parentId ? "" : "sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4"}`}
          >
            <div className="min-w-0">
              <h2 className="break-words text-sm font-semibold leading-relaxed">
                {row.parentId && (
                  <span className="block text-[11px] font-normal text-slate-500 dark:text-slate-400">
                    {language === "my" ? row.parentNameMy || row.parentName : row.parentName} →
                  </span>
                )}
                {childIds.length > 0 ? (
                  <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={childIds.map((id) => `category-row-${id}`).join(" ")}
                    onClick={onToggle}
                    className="inline-flex max-w-full items-center gap-2 rounded-md text-left hover:text-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 dark:hover:text-emerald-300"
                  >
                    <ChevronDown
                      size={16}
                      aria-hidden="true"
                      className={`shrink-0 transition-transform ${expanded ? "" : "-rotate-90"}`}
                    />
                    <span className="min-w-0 break-words">
                      {language === "my" ? row.nameMy || row.name : row.name}
                    </span>
                  </button>
                ) : language === "my" ? (
                  row.nameMy || row.name
                ) : (
                  row.name
                )}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px]">
                <span
                  className={`rounded-full px-2 py-0.5 ${row.type === "INCOME" ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : "bg-orange-50 text-orange-800 dark:bg-orange-950 dark:text-orange-300"}`}
                >
                  {t(row.type === "INCOME" ? "income" : "expense")}
                </span>
                {!!row.childCount && (
                  <span className="text-emerald-700 dark:text-emerald-300">
                    {t("group")} · {row.childCount}
                  </span>
                )}
                {row.isDefault && (
                  <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                    <LockKeyhole size={11} aria-hidden="true" />
                    {t("default")}
                  </span>
                )}
                <span className="text-slate-500 dark:text-slate-400">
                  {row.transactionCount} {t("entries")}
                </span>
              </div>
            </div>
            <div className={`min-w-0 ${row.parentId ? "" : "sm:text-right"}`}>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                {t(row.type === "INCOME" ? "monthlyIncome" : "monthlySpent")}
              </p>
              <p className="break-words text-sm font-semibold tabular-nums">
                {(row.monthlyTotals ?? [{ currency, amount: row.monthlyTotal }]).map((total) => (
                  <span key={total.currency} className="block">
                    {formatMoney(total.amount, total.currency, language)}
                  </span>
                ))}
              </p>
            </div>
          </div>
          {!archived && (
            <button
              ref={setActivatorNodeRef}
              {...attributes}
              {...listeners}
              type="button"
              disabled={busy || reorderDisabled}
              aria-label={`${t("drag")}: ${language === "my" ? row.nameMy : row.name}`}
              className="touch-none rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <GripVertical size={16} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1">
            {!row.parentId && !archived && (
              <button
                type="button"
                disabled={busy}
                onClick={onAddChild}
                className="mr-1 rounded-lg px-2 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950"
              >
                + {t("subcategory")}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              aria-label={`${t("edit")}: ${row.name}`}
              title={t("edit")}
              onClick={onEdit}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-800"
            >
              <Pencil size={16} />
            </button>
            <button
              type="button"
              disabled={busy}
              aria-label={t(archived ? "restore" : "archive")}
              title={t(archived ? "restore" : "archive")}
              onClick={() => onOperation({ row, kind: archived ? "restore" : "archive" })}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-800"
            >
              {archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}
            </button>
            <button
              type="button"
              disabled={busy || row.isDefault}
              aria-label={
                row.isDefault ? t("locked") : t(row.referenceCount ? "archive" : "delete")
              }
              title={row.isDefault ? t("locked") : t(row.referenceCount ? "archive" : "delete")}
              onClick={() => onOperation({ row, kind: "delete" })}
              className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-30 dark:text-red-400 dark:hover:bg-red-950"
            >
              <Trash2 size={16} />
            </button>
          </div>
          {!archived && (
            <div className="flex gap-1">
              <button
                type="button"
                disabled={busy || first || reorderDisabled}
                aria-label={t("moveUp")}
                onClick={() => onMove(-1)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-25 dark:hover:bg-slate-800"
              >
                <ArrowUp size={15} />
              </button>
              <button
                type="button"
                disabled={busy || last || reorderDisabled}
                aria-label={t("moveDown")}
                onClick={() => onMove(1)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-25 dark:hover:bg-slate-800"
              >
                <ArrowDown size={15} />
              </button>
            </div>
          )}
        </div>
      </div>
      {children}
    </li>
  );
}

export function CategoryManager({ data }: { data: CategoryData }) {
  const { t, language } = useCategoryLanguage();
  const router = useRouter();
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
  const [type, setType] = useState<"INCOME" | "EXPENSE">("EXPENSE"),
    [archived, setArchived] = useState(false);
  const [rows, setRows] = useState(data.categories),
    [orderVersion, setOrderVersion] = useState(data.orderVersion);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [ok, setOk] = useState(false);
  const [form, setForm] = useState<{
    category?: CategoryRecord;
    suggestion?: CategorySuggestion;
    parentId?: string;
  } | null>(null);
  const [search, setSearch] = useState("");
  const normalizeSearch = (value: string) => value.normalize("NFKC").toLocaleLowerCase().trim();
  const query = normalizeSearch(search);
  const matchesSearch = (row: CategoryRecord, value: string) =>
    normalizeSearch(row.name).includes(value) || normalizeSearch(row.nameMy).includes(value);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(() => new Set());
  const [operation, setOperation] = useState<Operation | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  useEffect(() => {
    setRows(data.categories);
    setOrderVersion(data.orderVersion);
  }, [data]);
  const visible = categoryTreeOrder(
    rows
      .filter((row) => row.type === type && row.isArchived === archived)
      .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id)),
  );
  const ids = visible.map((row) => row.id);
  const matched = new Set(visible.filter((row) => matchesSearch(row, query)).map((row) => row.id));
  const shown = new Set(
    visible
      .filter(
        (row) =>
          matched.has(row.id) ||
          (row.parentId && matched.has(row.parentId)) ||
          visible.some((child) => child.parentId === row.id && matched.has(child.id)),
      )
      .map((row) => row.id),
  );

  const persistOrder = async (nextIds: string[]) => {
    if (busy || archived || query) return;
    const before = rows;
    setBusy(true);
    setMessage("");
    const positions = new Map(nextIds.map((id, index) => [id, index]));
    setRows((current) =>
      current.map((row) =>
        positions.has(row.id) ? { ...row, position: positions.get(row.id)! } : row,
      ),
    );
    const result = await categoryRequest("/reorder", "PATCH", { type, ids: nextIds, orderVersion });
    if (!result.ok) setRows(before);
    else if (result.orderVersion !== undefined) setOrderVersion(result.orderVersion);
    setMessage(result.code);
    setOk(result.ok);
    setBusy(false);
    router.refresh();
  };
  const onDragEnd = (event: DragEndEvent) => {
    if (!event.over || event.active.id === event.over.id) return;
    const from = ids.indexOf(String(event.active.id)),
      to = ids.indexOf(String(event.over.id));
    if (from >= 0 && to >= 0 && visible[from].parentId === visible[to].parentId)
      void persistOrder(arrayMove(ids, from, to));
  };
  const displayName = (id: unknown) => {
    const row = rows.find((item) => item.id === id);
    return row ? (language === "my" ? row.nameMy : row.name) : "";
  };
  function renderCategory(row: CategoryRecord, index: number): React.ReactNode {
    const nested = visible.filter((child) => child.parentId === row.id);
    return (
      <CategoryCard
        key={row.id}
        parentColor={rows.find((parent) => parent.id === row.parentId)?.color}
        row={row}
        currency={data.currency}
        busy={busy}
        archived={archived}
        first={!visible.slice(0, index).some((item) => item.parentId === row.parentId)}
        last={!visible.slice(index + 1).some((item) => item.parentId === row.parentId)}
        reorderDisabled={!!query}
        hidden={
          !shown.has(row.id) ||
          (!!row.parentId &&
            visible.some((parent) => parent.id === row.parentId) &&
            !expandedGroups.has(row.parentId))
        }
        expanded={expandedGroups.has(row.id)}
        childIds={visible.filter((child) => child.parentId === row.id).map((child) => child.id)}
        onToggle={() =>
          setExpandedGroups((current) => {
            const next = new Set(current);
            if (next.has(row.id)) next.delete(row.id);
            else next.add(row.id);
            return next;
          })
        }
        onAddChild={() => {
          setExpandedGroups((current) => new Set(current).add(row.id));
          setForm({ parentId: row.id });
        }}
        onEdit={() => setForm({ category: row })}
        onOperation={setOperation}
        onMove={(direction) => {
          const siblings = visible
            .map((item, i) => ({ item, i }))
            .filter(({ item }) => item.parentId === row.parentId);
          const target = siblings[siblings.findIndex(({ i }) => i === index) + direction]?.i ?? -1;
          if (target >= 0 && target < ids.length) void persistOrder(arrayMove(ids, index, target));
        }}
      >
        {nested.length > 0 ? (
          <ul
            hidden={!expandedGroups.has(row.id)}
            className="grid grid-cols-1 gap-3 border-t [&[hidden]]:hidden border-slate-100 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-950/30 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            {nested.map((child) => renderCategory(child, visible.indexOf(child)))}
          </ul>
        ) : undefined}
      </CategoryCard>
    );
  }
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold leading-loose">{t("title")}</h1>
          <p className="mt-1 text-sm leading-loose text-slate-500 dark:text-slate-400">
            {t("subtitle")}
          </p>
        </div>
        <button
          type="button"
          disabled={busy || !hydrated}
          onClick={() => setForm({})}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
        >
          <Plus size={18} />
          {t("add")}
        </button>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label={t("type")}
          className="flex rounded-xl bg-slate-200/60 p-1 dark:bg-slate-900"
        >
          {(["EXPENSE", "INCOME"] as const).map((value) => (
            <button
              key={value}
              id={`category-tab-${value}`}
              type="button"
              role="tab"
              aria-selected={type === value}
              aria-controls="category-panel"
              disabled={busy}
              onClick={() => {
                setType(value);
                setMessage("");
              }}
              className={`rounded-lg px-4 py-2.5 text-sm font-medium ${type === value ? "bg-white text-emerald-800 shadow-sm dark:bg-slate-800 dark:text-emerald-300" : "text-slate-500"}`}
            >
              {t(value === "INCOME" ? "income" : "expense")}
            </button>
          ))}
        </div>
        <div role="group" aria-label={t("archivedTab")} className="flex gap-2 text-xs">
          {[false, true].map((value) => (
            <button
              key={String(value)}
              type="button"
              disabled={busy}
              aria-pressed={archived === value}
              onClick={() => {
                setArchived(value);
                setMessage("");
              }}
              className={`rounded-full border px-3 py-2 ${archived === value ? "border-emerald-700 text-emerald-800 dark:text-emerald-300" : "border-slate-200 text-slate-500 dark:border-slate-700"}`}
            >
              {t(value ? "archivedTab" : "active")}
            </button>
          ))}
        </div>
      </div>
      {message && (
        <p
          role={ok ? "status" : "alert"}
          className={`rounded-xl p-4 text-sm leading-loose ${ok ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200" : "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200"}`}
        >
          {t(message)}
          {!ok && (
            <button onClick={() => router.refresh()} className="ml-3 underline">
              {t("reload")}
            </button>
          )}
        </p>
      )}
      <div className="relative max-w-xl">
        <Search
          size={18}
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-3.5 text-slate-400"
        />
        <input
          type="search"
          aria-label={language === "my" ? "အမျိုးအစား ရှာရန်" : "Search categories"}
          placeholder={
            language === "my"
              ? "အမျိုးအစား၊ အုပ်စုခွဲ ရှာရန်…"
              : "Search categories or subcategories…"
          }
          value={search}
          maxLength={100}
          onChange={(event) => {
            const value = event.target.value;
            setSearch(value);
            const term = normalizeSearch(value);
            setExpandedGroups(
              new Set(
                term
                  ? rows
                      .filter(
                        (row) =>
                          !row.parentId &&
                          (matchesSearch(row, term) ||
                            rows.some(
                              (child) => child.parentId === row.id && matchesSearch(child, term),
                            )),
                      )
                      .map((row) => row.id)
                  : [],
              ),
            );
          }}
          className="w-full min-w-0 rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-12 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 dark:border-slate-700 dark:bg-slate-900"
        />
        {search && (
          <button
            type="button"
            aria-label={language === "my" ? "ရှာဖွေမှု ရှင်းရန်" : "Clear search"}
            onClick={() => {
              setSearch("");
              setExpandedGroups(new Set());
            }}
            className="absolute right-1 top-1 rounded-lg p-2.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={17} aria-hidden="true" />
          </button>
        )}
      </div>
      <section id="category-panel" role="tabpanel" aria-labelledby={`category-tab-${type}`}>
        {shown.size === 0 ? (
          <div className={panelClass}>
            <EmptyState
              title={
                query
                  ? language === "my"
                    ? "ကိုက်ညီသော အမျိုးအစား မတွေ့ပါ။"
                    : "No matching categories."
                  : t(archived ? "noArchived" : "empty")
              }
              hint={
                query
                  ? language === "my"
                    ? "အခြားအမည်ဖြင့် ရှာကြည့်ပါ။"
                    : "Try another name or clear your search."
                  : t("emptyHint")
              }
            />
          </div>
        ) : (
          <DndContext
            id={`category-sort-${type}`}
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={onDragEnd}
            accessibility={{
              screenReaderInstructions: { draggable: t("dragHint") },
              announcements: {
                onDragStart: ({ active }) => `${t("pickedUp")}: ${displayName(active.id)}`,
                onDragOver: ({ active, over }) =>
                  over
                    ? `${t("moved")}: ${displayName(active.id)}, ${ids.indexOf(String(over.id)) + 1}`
                    : undefined,
                onDragEnd: ({ active }) => `${t("dropped")}: ${displayName(active.id)}`,
                onDragCancel: () => t("cancelled"),
              },
            }}
          >
            <SortableContext items={ids} strategy={rectSortingStrategy}>
              <ul className="grid grid-cols-1 gap-3">
                {visible
                  .filter(
                    (row) => !row.parentId || !visible.some((parent) => parent.id === row.parentId),
                  )
                  .map((row) => renderCategory(row, visible.indexOf(row)))}
              </ul>
            </SortableContext>
          </DndContext>
        )}
      </section>
      {!archived && data.suggestions.some((suggestion) => suggestion.type === type) && (
        <section className={`${panelClass} p-5 sm:p-6`}>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Sparkles size={18} className="text-amber-600" />
            {t("suggestions")}
          </h2>
          <p className="mt-2 text-xs leading-loose text-slate-500 dark:text-slate-400">
            {t("suggestionHint")}
          </p>
          <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {data.suggestions
              .filter((suggestion) => suggestion.type === type)
              .map((suggestion) => (
                <li
                  key={suggestion.name}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-sm font-medium leading-loose">
                      <CategoryGlyph value={suggestion.icon} size={17} />
                      {language === "my" ? suggestion.nameMy : suggestion.name}
                    </p>
                    <p className="mt-1 text-[10px] text-slate-500">
                      {suggestion.matches} {t("matches")}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setForm({ suggestion })}
                    className="shrink-0 rounded-lg border border-emerald-700 px-2 py-2 text-xs leading-loose text-emerald-800 dark:text-emerald-300"
                  >
                    {t("useSuggestion")}
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}
      {form && (
        <CategoryForm
          type={type}
          categories={rows}
          parentId={form.parentId}
          category={form.category}
          suggestion={form.suggestion}
          onClose={() => setForm(null)}
          onSaved={(code) => {
            setForm(null);
            setMessage(code);
            setOk(true);
            router.refresh();
          }}
        />
      )}
      {operation && (
        <ConfirmCategory
          operation={operation}
          busy={busy}
          onClose={() => setOperation(null)}
          onConfirm={async () => {
            setBusy(true);
            const result =
              operation.kind === "delete"
                ? await categoryRequest(`/${operation.row.id}`, "DELETE")
                : await categoryRequest(`/${operation.row.id}`, "PATCH", {
                    isArchived: operation.kind === "archive",
                    version: operation.row.version,
                  });
            setMessage(result.code);
            setOk(result.ok);
            setBusy(false);
            setOperation(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

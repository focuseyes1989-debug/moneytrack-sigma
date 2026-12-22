"use client";

import { forwardRef, useEffect, useId, useRef, useState, type ComponentProps } from "react";
import { createPortal } from "react-dom";
import { Check, Search, X } from "lucide-react";
import { useLanguage } from "@/components/auth/language";
import { cn } from "@/lib/utils";

type Choice = { value: string; label: string; group: string; disabled: boolean; selected: boolean };

/** Keeps native form values, validation and change events; adds a touch-friendly picker. */
export const ComboBox = forwardRef<HTMLSelectElement, ComponentProps<"select">>(
  ({ children, className, onPointerDown, onClick, onKeyDown, ...props }, forwardedRef) => {
    const native = useRef<HTMLSelectElement>(null);
    const [picker, setPicker] = useState<{
      title: string;
      choices: Choice[];
      anchor: {
        left: number;
        top: number | "auto";
        bottom: number | "auto";
        width: number;
        maxHeight: number;
      } | null;
    } | null>(null);
    const [search, setSearch] = useState("");
    const dialog = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    const isOpen = picker !== null;
    const isAnchored = Boolean(picker?.anchor);
    useEffect(() => {
      if (!isOpen) return;
      const node = dialog.current;
      node?.showModal();
      const viewport = window.visualViewport;
      const fitTouchKeyboard = () => {
        if (!node || isAnchored || !viewport) return;
        const gap = window.innerHeight - viewport.height - viewport.offsetTop;
        if (viewport.scale <= 1.05 && gap > 100) {
          node.style.top = `${viewport.offsetTop + 12}px`;
          node.style.bottom = "auto";
          node.style.maxHeight = `${Math.max(120, viewport.height - 24)}px`;
        } else {
          for (const property of ["top", "bottom", "max-height"])
            node.style.removeProperty(property);
        }
      };
      fitTouchKeyboard();
      viewport?.addEventListener("resize", fitTouchKeyboard, { passive: true });
      viewport?.addEventListener("scroll", fitTouchKeyboard, { passive: true });
      if (window.matchMedia("(min-width: 768px) and (hover: hover) and (pointer: fine)").matches) {
        node
          ?.querySelector<HTMLInputElement>('input[type="search"]')
          ?.focus({ preventScroll: true });
      }
      return () => {
        viewport?.removeEventListener("resize", fitTouchKeyboard);
        viewport?.removeEventListener("scroll", fitTouchKeyboard);
        node?.close();
        native.current?.focus({ preventScroll: true });
      };
    }, [isOpen, isAnchored]);
    const { language } = useLanguage();
    const my = language === "my";
    const open = () => {
      const field = native.current;
      if (!field || field.matches(":disabled") || field.multiple) return false;
      const rect = field.getBoundingClientRect();
      const desktop = window.matchMedia(
        "(min-width: 768px) and (hover: hover) and (pointer: fine)",
      ).matches;
      const height = Math.min(
        480,
        90 + (field.options.length > 7 ? 56 : 0) + field.options.length * 48,
      );
      const below = window.innerHeight - rect.bottom - 16;
      const above = rect.top - 16;
      const upwards = below < Math.min(height, 240) && above > below;
      const maxHeight = Math.min(height, Math.max(160, upwards ? above : below));
      const width = Math.min(400, Math.max(280, rect.width));
      const label = Array.from(field.labels?.[0]?.childNodes ?? [])
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent?.trim())
        .filter(Boolean)
        .join(" ");
      setSearch("");
      setPicker({
        anchor: desktop
          ? {
              left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)),
              top: upwards ? "auto" : rect.bottom + 6,
              bottom: upwards ? window.innerHeight - rect.top + 6 : "auto",
              width,
              maxHeight,
            }
          : null,
        title:
          field.getAttribute("aria-label") || label || (my ? "ရွေးချယ်ပါ" : "Choose an option"),
        choices: Array.from(field.options)
          .filter((option) => !option.hidden)
          .map((option) => ({
            value: option.value,
            label: option.label,
            group:
              option.parentElement instanceof HTMLOptGroupElement ? option.parentElement.label : "",
            disabled:
              option.disabled ||
              (option.parentElement instanceof HTMLOptGroupElement &&
                option.parentElement.disabled),
            selected: option.selected,
          })),
      });
      return true;
    };
    const choices =
      picker?.choices.filter((option) =>
        `${option.label} ${option.group}`
          .toLocaleLowerCase()
          .includes(search.trim().toLocaleLowerCase()),
      ) ?? [];
    return (
      <>
        <select
          {...props}
          ref={(element) => {
            native.current = element;
            if (typeof forwardedRef === "function") forwardedRef(element);
            else if (forwardedRef) forwardedRef.current = element;
          }}
          className={cn("moneytrack-combobox", className)}
          onPointerDown={(event) => {
            onPointerDown?.(event);
            if (!event.defaultPrevented && !props.multiple) event.preventDefault();
          }}
          onClick={(event) => {
            onClick?.(event);
            if (!event.defaultPrevented && open()) event.preventDefault();
          }}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            if (
              !event.defaultPrevented &&
              ["Enter", " ", "ArrowDown", "ArrowUp"].includes(event.key) &&
              open()
            )
              event.preventDefault();
          }}
        >
          {children}
        </select>
        {picker &&
          createPortal(
            <dialog
              data-combo-box-picker
              ref={dialog}
              aria-labelledby={titleId}
              style={picker.anchor ? { ...picker.anchor, transform: "none" } : undefined}
              className={cn(
                "fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 top-auto m-0 max-h-[75dvh] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 flex-col gap-3 overflow-hidden rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-2xl outline-none backdrop:bg-black/40 open:flex",
                picker?.anchor && "rounded-xl backdrop:bg-transparent",
              )}
              onClose={(event) => {
                event.stopPropagation();
                setPicker(null);
              }}
              onCancel={(event) => {
                event.stopPropagation();
                setPicker(null);
              }}
              onClick={(event) => event.stopPropagation()}
              onPointerDown={(event) => {
                event.stopPropagation();
                if (event.target === event.currentTarget) {
                  const box = event.currentTarget.getBoundingClientRect();
                  if (
                    event.clientX < box.left ||
                    event.clientX > box.right ||
                    event.clientY < box.top ||
                    event.clientY > box.bottom
                  )
                    setPicker(null);
                }
              }}
            >
              <div className="flex min-h-9 items-center justify-between gap-3">
                <h2
                  id={titleId}
                  className="min-w-0 break-words text-base font-semibold leading-relaxed"
                >
                  {picker.title}
                </h2>
                <button
                  type="button"
                  aria-label={my ? "ပိတ်ရန်" : "Close"}
                  onClick={() => setPicker(null)}
                  className="-my-1 -mr-1 flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent"
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              </div>
              {(picker?.choices.length ?? 0) > 7 && (
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={my ? "ရှာဖွေရန်…" : "Search options…"}
                    aria-label={my ? "ရွေးချယ်စရာ ရှာရန်" : "Search options"}
                    className="mt-control pl-9"
                  />
                </div>
              )}
              <div
                role="listbox"
                aria-label={picker?.title}
                className={cn(
                  "max-h-[48dvh] min-h-0 space-y-1 overflow-y-auto overscroll-contain pr-1",
                  picker?.anchor && "max-h-none",
                )}
                onKeyDown={(event) => {
                  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
                  event.preventDefault();
                  const options = Array.from(
                    event.currentTarget.querySelectorAll<HTMLButtonElement>(
                      "button:not(:disabled)",
                    ),
                  );
                  const current = options.indexOf(document.activeElement as HTMLButtonElement);
                  const next =
                    event.key === "Home"
                      ? 0
                      : event.key === "End"
                        ? options.length - 1
                        : (current + (event.key === "ArrowDown" ? 1 : -1) + options.length) %
                          options.length;
                  options[next]?.focus();
                }}
              >
                {choices.map((option, index) => (
                  <div key={`${option.value}-${index}`}>
                    {option.group && option.group !== choices[index - 1]?.group && (
                      <p className="px-3 pb-1 pt-3 text-xs font-semibold text-muted-foreground">
                        {option.group}
                      </p>
                    )}
                    <button
                      type="button"
                      role="option"
                      aria-selected={option.selected}
                      disabled={option.disabled}
                      className={cn(
                        "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm leading-relaxed transition-colors hover:bg-accent disabled:opacity-40",
                        option.selected &&
                          "bg-emerald-50 font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
                      )}
                      onClick={() => {
                        const field = native.current;
                        setPicker(null);
                        if (!field || field.matches(":disabled")) return;
                        field.value = option.value;
                        field.dispatchEvent(new Event("change", { bubbles: true }));
                      }}
                    >
                      <span className="min-w-0 flex-1 break-words">{option.label}</span>
                      {option.selected && <Check className="size-4 shrink-0" aria-hidden="true" />}
                    </button>
                  </div>
                ))}
                {!choices.length && (
                  <p className="px-3 py-5 text-center text-sm text-muted-foreground">
                    {my ? "မတွေ့ပါ" : "No options found"}
                  </p>
                )}
              </div>
            </dialog>,
            document.body,
          )}
      </>
    );
  },
);
ComboBox.displayName = "ComboBox";

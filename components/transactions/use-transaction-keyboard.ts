"use client";
import { useEffect } from "react";

/** Android/iOS can resize only the visual viewport when their keyboard opens. */
export function useTransactionKeyboard() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    let frame = 0;
    let revealFocus = false;
    const update = () => {
      frame = 0;
      const gap = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      const inset =
        window.matchMedia("(max-width: 1279px)").matches && viewport.scale <= 1.05 && gap > 100
          ? gap
          : 0;
      root.style.setProperty("--transaction-keyboard-inset", `${inset}px`);
      root.toggleAttribute("data-transaction-keyboard-open", inset > 0);
      if (revealFocus && inset > 0) {
        const field = document.activeElement;
        const form = document.querySelector("[data-transaction-form]");
        const actions = document.querySelector("[data-transaction-actions]");
        if (
          field instanceof HTMLElement &&
          form?.contains(field) &&
          field.matches(
            'input:not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]',
          )
        ) {
          const visibleBottom =
            viewport.offsetTop +
            viewport.height -
            (actions?.getBoundingClientRect().height ?? 0) -
            12;
          const rect = field.getBoundingClientRect();
          const headerBottom =
            document.querySelector(".app-topbar")?.getBoundingClientRect().bottom ?? 0;
          const visibleTop = Math.max(viewport.offsetTop, headerBottom) + 12;
          const overflow = rect.bottom - visibleBottom;
          const adjustment = overflow > 0 ? overflow : Math.min(0, rect.top - visibleTop);
          if (adjustment) window.scrollBy({ top: adjustment, behavior: "instant" });
        }
      }
      revealFocus = false;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const resize = () => {
      revealFocus = true;
      schedule();
    };
    viewport.addEventListener("resize", resize, { passive: true });
    viewport.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("focusin", resize);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", resize);
      document.removeEventListener("focusin", resize);
      root.style.removeProperty("--transaction-keyboard-inset");
      root.removeAttribute("data-transaction-keyboard-open");
    };
  }, []);
}

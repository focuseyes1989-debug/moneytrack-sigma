"use client";
import { useEffect, type RefObject } from "react";

export function useQuickEntryKeyboard(dialog: RefObject<HTMLDialogElement | null>) {
  useEffect(() => {
    const viewport = window.visualViewport;
    const node = dialog.current;
    if (!viewport || !node) return;
    let frame = 0;
    let revealFocus = false;
    const reset = () => {
      for (const property of ["top", "bottom", "height", "max-height", "margin-block"])
        node.style.removeProperty(property);
    };
    const update = () => {
      frame = 0;
      const gap = window.innerHeight - viewport.height - viewport.offsetTop;
      const keyboard =
        window.matchMedia("(max-width: 1279px)").matches && viewport.scale <= 1.05 && gap > 100;
      if (keyboard) {
        node.style.top = `${viewport.offsetTop + 12}px`;
        node.style.bottom = "auto";
        node.style.height = `${Math.max(0, viewport.height - 24)}px`;
        node.style.maxHeight = `${Math.max(0, viewport.height - 24)}px`;
        node.style.marginBlock = "0";
        const field = document.activeElement;
        const fields = node.querySelector<HTMLElement>("[data-entry-scroll]");
        if (
          revealFocus &&
          fields &&
          field instanceof HTMLElement &&
          fields.contains(field) &&
          field.matches("input, textarea, [contenteditable=true]")
        ) {
          const bounds = fields.getBoundingClientRect();
          const rect = field.getBoundingClientRect();
          const overflow = rect.bottom - bounds.bottom + 8;
          const adjustment = overflow > 0 ? overflow : Math.min(0, rect.top - bounds.top - 8);
          if (adjustment) fields.scrollBy({ top: adjustment, behavior: "instant" });
        }
      } else reset();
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
    node.addEventListener("focusin", resize);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", resize);
      node.removeEventListener("focusin", resize);
      reset();
    };
  }, [dialog]);
}

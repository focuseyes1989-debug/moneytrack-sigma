"use client";
import { useEffect } from "react";

/** Shared by all authenticated pages, including dialogs and searchable pickers. */
export function useMobileKeyboard() {
  useEffect(() => {
    const viewport = window.visualViewport;
    const root = document.documentElement;
    let frame = 0;
    let baseline = window.innerHeight;
    let width = window.innerWidth;
    let open = false;
    const update = () => {
      frame = 0;
      if (Math.abs(width - window.innerWidth) > 50) {
        width = window.innerWidth;
        baseline = window.innerHeight;
      }
      baseline = Math.max(baseline, window.innerHeight);
      const field = document.activeElement;
      const editing =
        field instanceof HTMLElement &&
        field.matches(
          'textarea, [contenteditable="true"], input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="button"]):not([type="submit"]):not([type="color"])',
        );
      const visualGap = viewport ? window.innerHeight - viewport.height : 0;
      if (!editing && !open && visualGap <= 100) baseline = window.innerHeight;
      const resizedLayout = baseline - window.innerHeight > 100 && (editing || open);
      open =
        window.matchMedia("(max-width: 1279px)").matches &&
        (viewport?.scale ?? 1) <= 1.05 &&
        (visualGap > 100 || resizedLayout);
      root.toggleAttribute("data-mobile-keyboard-open", open);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const focus = () => {
      const gap = viewport ? window.innerHeight - viewport.height : 0;
      if (!open && gap <= 100) baseline = window.innerHeight;
      schedule();
    };
    viewport?.addEventListener("resize", schedule, { passive: true });
    viewport?.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", schedule);
      viewport?.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", schedule);
      root.removeAttribute("data-mobile-keyboard-open");
    };
  }, []);
}

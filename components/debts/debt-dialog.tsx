"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { useQuickEntryKeyboard } from "@/components/dashboard/use-quick-entry-keyboard";
export function DebtDialog({
  title,
  close,
  children,
  busy = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useQuickEntryKeyboard(ref);
  useEffect(() => {
    const node = ref.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={() => {
        if (!ref.current?.open) close();
      }}
      onCancel={(e) => {
        if (busy) e.preventDefault();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-hidden rounded-2xl border bg-card p-0 text-card-foreground shadow-xl backdrop:bg-black/50 open:flex open:flex-col"
    >
      <header className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3">
        <h2 className="font-semibold">{title}</h2>
        <button
          type="button"
          aria-label="Close"
          disabled={busy}
          onClick={close}
          className="flex size-11 items-center justify-center rounded-xl"
        >
          <X size={18} />
        </button>
      </header>
      {children}
    </dialog>
  );
}

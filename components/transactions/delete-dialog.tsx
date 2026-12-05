"use client";
import { useEffect, useRef } from "react";
import { useTransactionLanguage } from "./messages";
import { buttonClass } from "./ui";
export function DeleteDialog({
  busy,
  onClose,
  onConfirm,
}: {
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useTransactionLanguage();
  useEffect(() => {
    const node = ref.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
      aria-labelledby="delete-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-950/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
    >
      <h2 id="delete-title" className="text-lg font-semibold">
        {t("delete")}
      </h2>
      <p className="mt-4 text-sm leading-loose">{t("confirmDelete")}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button
          autoFocus
          type="button"
          disabled={busy}
          onClick={() => ref.current?.close()}
          className={buttonClass}
        >
          {t("cancel")}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className="rounded-xl bg-red-700 px-4 py-2.5 text-sm text-white disabled:opacity-50"
        >
          {t(busy ? "loading" : "confirm")}
        </button>
      </div>
    </dialog>
  );
}

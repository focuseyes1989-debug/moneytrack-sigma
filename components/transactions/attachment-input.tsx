"use client";
import { useState } from "react";
import { upload } from "@vercel/blob/client";
import { useTransactionLanguage } from "./messages";
import { buttonClass } from "./ui";

export function AttachmentInput({
  userId,
  value,
  onChange,
  onBusy,
}: {
  userId: string;
  value: string | null;
  onChange: (id: string | null) => void;
  onBusy: (busy: boolean) => void;
}) {
  const { t } = useTransactionLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div>
      <label className="block text-sm font-medium" htmlFor="attachment-file">
        {t("attachment")}
      </label>
      <p className="mt-1 text-xs leading-loose text-slate-500 dark:text-slate-400">
        {t("imageHint")}
      </p>
      <input
        id="attachment-file"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={busy}
        className="mt-3 max-w-full text-sm"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          setError("");
          if (
            !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
            file.size < 1 ||
            file.size > 5 * 1024 * 1024
          ) {
            setError("imageSize");
            return;
          }
          setBusy(true);
          onBusy(true);
          try {
            const id = crypto.randomUUID();
            await upload(`receipts/${userId}/${id}`, file, {
              access: "private",
              contentType: file.type,
              handleUploadUrl: "/api/attachments/upload",
              clientPayload: JSON.stringify({ id, size: file.size, contentType: file.type }),
            });
            const response = await fetch("/api/attachments/complete", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ id }),
            });
            if (!response.ok) throw new Error();
            onChange(id);
          } catch {
            setError("uploadFailed");
          } finally {
            setBusy(false);
            onBusy(false);
          }
        }}
      />
      {busy && (
        <p role="status" className="mt-2 text-sm">
          {t("uploading")}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {t(error)}
        </p>
      )}
      {value && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <a
            href={`/api/attachments/${value}`}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-medium text-emerald-700 underline dark:text-emerald-400"
          >
            {t("viewAttachment")}
          </a>
          <button
            type="button"
            disabled={busy}
            onClick={() => onChange(null)}
            className={buttonClass}
          >
            {t("remove")}
          </button>
        </div>
      )}
    </div>
  );
}

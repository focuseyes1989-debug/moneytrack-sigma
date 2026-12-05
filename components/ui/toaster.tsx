"use client";
import { createContext, useCallback, useContext, useId, useRef, useState } from "react";
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "./toast";
export type ToastMessage = {
  title: string;
  description?: string;
  variant?: "default" | "success" | "destructive";
  duration?: number;
};
type Entry = ToastMessage & { id: string; open: boolean };
const Context = createContext<{
  toast: (message: ToastMessage) => string;
  dismiss: (id?: string) => void;
} | null>(null);
export function ToasterProvider({ children }: { children: React.ReactNode }) {
  const [entries, setEntries] = useState<Entry[]>([]),
    prefix = useId(),
    counter = useRef(0);
  const toast = useCallback(
    (message: ToastMessage) => {
      const id = `${prefix}-${++counter.current}`;
      setEntries((rows) =>
        [...rows.filter((r) => r.open), { ...message, id, open: true }].slice(-3),
      );
      return id;
    },
    [prefix],
  );
  const dismiss = useCallback(
    (id?: string) =>
      setEntries((rows) =>
        rows.map((row) => (!id || row.id === id ? { ...row, open: false } : row)),
      ),
    [],
  );
  return (
    <Context.Provider value={{ toast, dismiss }}>
      <ToastProvider duration={6500} swipeDirection="right">
        {children}
        {entries.map(({ id, title, description, variant = "default", duration, open }) => (
          <Toast
            key={id}
            open={open}
            onOpenChange={(value) => {
              if (!value) dismiss(id);
            }}
            variant={variant}
            duration={duration}
            type={variant === "destructive" ? "foreground" : "background"}
            className="pr-14"
          >
            <div className="grid min-w-0 gap-1 break-words">
              <ToastTitle>{title}</ToastTitle>
              {description && <ToastDescription>{description}</ToastDescription>}
            </div>
            <ToastClose />
          </Toast>
        ))}
        <ToastViewport label="Notifications / အသိပေးချက်များ ({hotkey})" />
      </ToastProvider>
    </Context.Provider>
  );
}
export function useToast() {
  const context = useContext(Context);
  if (!context) throw new Error("useToast requires ToasterProvider");
  return context;
}

"use client";
import { useState, useSyncExternalStore } from "react";
const subscribe = (callback: () => void) => {
  const media = window.matchMedia("(max-width: 639px)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
};
export function MobileDisclosure({
  title,
  children,
  defaultOpen = false,
  className = "",
}: {
  title: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
}) {
  const mobile = useSyncExternalStore(
    subscribe,
    () => window.matchMedia("(max-width: 639px)").matches,
    () => false,
  );
  const [expanded, setExpanded] = useState<boolean | null>(null);
  const open = expanded ?? (!mobile || defaultOpen);
  return (
    <details open={open} data-mobile-ready={mobile ? "true" : "desktop"} className={className}>
      <summary
        onClick={(event) => {
          event.preventDefault();
          setExpanded(!open);
        }}
        className="min-h-11 cursor-pointer py-3 text-sm font-semibold marker:text-emerald-700"
      >
        {title}
      </summary>
      {children}
    </details>
  );
}

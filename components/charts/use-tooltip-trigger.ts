"use client";
import { useSyncExternalStore } from "react";

const touchQuery = "(hover: none) and (pointer: coarse)";
function subscribeTouchMode(callback: () => void) {
  const media = window.matchMedia(touchQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
export function useTooltipTrigger() {
  const touch = useSyncExternalStore(
    subscribeTouchMode,
    () => window.matchMedia(touchQuery).matches,
    () => false,
  );
  return touch ? "click" : "hover";
}

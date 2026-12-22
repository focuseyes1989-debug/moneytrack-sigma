"use client";
import { createContext, useContext, useEffect, useRef } from "react";

export type PageAddAction = { path: string; label: string; run: () => void };
export const PageAddContext = createContext<{
  register: (action: PageAddAction) => () => void;
}>({ register: () => () => {} });

/** Lets the page's existing form handle both its New button and the shared +. */
export function usePageAddAction(path: string, label: string, run: () => void) {
  const { register } = useContext(PageAddContext);
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  }, [run]);
  useEffect(() => register({ path, label, run: () => latest.current() }), [register, path, label]);
}

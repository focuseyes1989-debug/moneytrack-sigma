"use client";
import { ThemeProvider } from "next-themes";
import { MotionConfig } from "framer-motion";
import { TooltipProvider } from "./tooltip";
import { ToasterProvider } from "./toaster";
export function UIProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <MotionConfig reducedMotion="user" transition={{ duration: 0.16, ease: "easeOut" }}>
        <TooltipProvider delayDuration={350}>
          <ToasterProvider>{children}</ToasterProvider>
        </TooltipProvider>
      </MotionConfig>
    </ThemeProvider>
  );
}

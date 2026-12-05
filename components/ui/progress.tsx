// Adapted from shadcn/ui (MIT). See SHADCN-LICENSE.txt.
"use client";

import * as React from "react";
import * as ProgressPrimitive from "@radix-ui/react-progress";

import { cn } from "@/lib/utils";
import { progressState } from "@/lib/ui";

const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root> & {
    tone?: "income" | "expense" | "neutral";
    label?: string;
  }
>(
  (
    { className, value, max = 100, tone = "income", label = "Progress / တိုးတက်မှု", ...props },
    ref,
  ) => {
    const state = progressState(value, max);
    return (
      <ProgressPrimitive.Root
        ref={ref}
        className={cn("relative h-2.5 w-full overflow-hidden rounded-full bg-muted", className)}
        value={state.value}
        max={state.max}
        aria-label={label}
        {...props}
      >
        <ProgressPrimitive.Indicator
          className={cn(
            "h-full rounded-full transition-[width] duration-200 motion-reduce:transition-none",
            tone === "income" ? "bg-income" : tone === "expense" ? "bg-expense" : "bg-foreground",
            state.percent === null && "w-1/3 animate-pulse motion-reduce:animate-none",
          )}
          style={state.percent === null ? undefined : { width: `${state.percent}%` }}
        />
      </ProgressPrimitive.Root>
    );
  },
);
Progress.displayName = ProgressPrimitive.Root.displayName;

export { Progress };

"use client";
import { createContext, useContext, useEffect, useRef, useState, type ComponentProps } from "react";
import { Tooltip } from "recharts";

const DismissedContext = createContext({ dismissed: false, version: 0 });

export function ChartInteraction({ children, className, ...props }: ComponentProps<"div">) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState({ dismissed: false, version: 0 });
  const activate = () =>
    setState((previous) =>
      previous.dismissed ? { dismissed: false, version: previous.version + 1 } : previous,
    );
  useEffect(() => {
    const dismiss = () =>
      setState((previous) => (previous.dismissed ? previous : { ...previous, dismissed: true }));
    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !ref.current?.contains(event.target)) {
        dismiss();
      }
    };
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    document.addEventListener("pointerdown", dismissOutside, true);
    document.addEventListener("keydown", dismissOnEscape);
    document.addEventListener("scroll", dismiss, { capture: true, passive: true });
    document.addEventListener("touchmove", dismiss, { capture: true, passive: true });
    return () => {
      document.removeEventListener("pointerdown", dismissOutside, true);
      document.removeEventListener("keydown", dismissOnEscape);
      document.removeEventListener("scroll", dismiss, true);
      document.removeEventListener("touchmove", dismiss, true);
    };
  }, []);
  return (
    <DismissedContext.Provider value={state}>
      <div
        {...props}
        ref={ref}
        className={`moneytrack-chart ${className ?? ""}`}
        onPointerDownCapture={(event) => {
          event.currentTarget.dataset.chartInput = "pointer";
          activate();
        }}
        onKeyDownCapture={(event) => {
          event.currentTarget.dataset.chartInput = "keyboard";
        }}
        onPointerEnter={activate}
        onFocusCapture={activate}
      >
        {children}
      </div>
    </DismissedContext.Provider>
  );
}

export function ChartTooltip(props: ComponentProps<typeof Tooltip>) {
  const { dismissed, version } = useContext(DismissedContext);
  return <Tooltip key={version} {...props} active={dismissed ? false : props.active} />;
}

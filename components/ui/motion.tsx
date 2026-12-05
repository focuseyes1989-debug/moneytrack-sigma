"use client";
import { motion, useReducedMotion, type HTMLMotionProps } from "framer-motion";
import { Button } from "./button";
import { cn } from "@/lib/utils";
const MotionButton = motion.create(Button);
export function AnimatedButton(props: React.ComponentProps<typeof MotionButton>) {
  const reduce = useReducedMotion();
  return (
    <MotionButton
      whileTap={reduce ? undefined : { scale: 0.98 }}
      transition={{ duration: 0.12 }}
      {...props}
    />
  );
}
export function MotionPanel({ className, children, ...props }: HTMLMotionProps<"div">) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      layout={!reduce}
      initial={false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: reduce ? 0 : -4 }}
      transition={{ duration: reduce ? 0 : 0.16 }}
      className={cn("min-w-0", className)}
      {...props}
    >
      {children}
    </motion.div>
  );
}

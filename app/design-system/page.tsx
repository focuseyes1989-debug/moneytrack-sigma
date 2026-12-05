import type { Metadata } from "next";
import { DesignSystemShowcase } from "@/components/ui/showcase";
export const metadata: Metadata = { title: "MoneyTrack · Design system" };
export default function DesignSystemPage() {
  return <DesignSystemShowcase />;
}

import type { Metadata } from "next";
import { InstallGuide } from "@/components/pwa/install-guide";

export const metadata: Metadata = {
  title: "Install MoneyTrack",
  description: "Add MoneyTrack to your phone Home Screen.",
};
export default function InstallPage() {
  return <InstallGuide />;
}

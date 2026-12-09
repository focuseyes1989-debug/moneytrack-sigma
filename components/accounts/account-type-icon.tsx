import { Banknote, Landmark, CreditCard, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

export type AccountType = "CASH" | "BANK" | "CARD" | "WALLET";
const icons = { CASH: Banknote, BANK: Landmark, CARD: CreditCard, WALLET: Wallet };
export function AccountTypeIcon({ type, className }: { type: AccountType; className?: string }) {
  const Icon = icons[type];
  return (
    <Icon
      aria-hidden="true"
      data-account-type={type}
      className={cn("size-5 shrink-0", className)}
    />
  );
}

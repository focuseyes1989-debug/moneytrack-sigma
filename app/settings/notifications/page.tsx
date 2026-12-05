import { prisma } from "@/lib/prisma";
import { transactionUser } from "@/lib/transactions/access";
import { preferencesSelect } from "@/lib/notifications/service";
import { NotificationsTab } from "@/components/settings/notifications-tab";
export default async function NotificationsPage() {
  const user = await transactionUser();
  return (
    <NotificationsTab
      initial={await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
        select: preferencesSelect,
      })}
    />
  );
}

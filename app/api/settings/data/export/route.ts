import { settingsRoute } from "@/lib/settings/http";
import { exportData } from "@/lib/settings/data";
import { TransactionError } from "@/lib/transactions/errors";
import { allowAttempt } from "@/lib/auth/rate-limit";
export const maxDuration = 60;
export async function GET(request: Request) {
  return settingsRoute(request, async (user) => {
    if (!(await allowAttempt("settings-export", user.id, 10)))
      throw new TransactionError("tooManyRequests", 429);
    const format = new URL(request.url).searchParams.get("format") ?? "json";
    if (format !== "json" && format !== "csv") throw new TransactionError("invalidInput");
    return new Response(await exportData(user, format), {
      headers: {
        "Content-Type":
          format === "json" ? "application/json; charset=utf-8" : "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="moneytrack-data.${format}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}

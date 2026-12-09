import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { dateRangeCookie, rememberedRangeUrl, type DateRangePage } from "./date-range-memory";

export async function restoreDateRange(
  userId: string,
  path: DateRangePage,
  params: Record<string, string | string[] | undefined>,
) {
  const store = await cookies();
  const url = rememberedRangeUrl(path, params, store.get(dateRangeCookie(userId, path))?.value);
  if (url) redirect(url);
}

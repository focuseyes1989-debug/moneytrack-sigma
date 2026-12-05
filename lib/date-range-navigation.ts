/** Apply committed dates without losing other values currently entered in the filter form. */
export function dateRangeUrl(
  path: "/dashboard" | "/transactions" | "/reports",
  entries: Iterable<[string, FormDataEntryValue]>,
  from: string,
  to: string,
  preset?: string,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of entries) {
    if (typeof value === "string" && value.trim()) params.set(key, value);
  }
  // Hidden inputs may still hold the previous render's dates when onChange runs.
  for (const [key, value] of [
    ["from", from],
    ["to", to],
  ]) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  if (preset) params.set("preset", preset);
  params.delete("page");
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

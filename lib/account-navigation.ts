/** Carry only account scope; each page keeps its own date/filter settings. */
export function transactionsNavigationHref(pathname: string, params: Pick<URLSearchParams, "get">) {
  if (pathname !== "/dashboard") return "/transactions";
  const scope = new URLSearchParams();
  for (const key of ["shop", "account"] as const) {
    const value = params.get(key);
    if (value) scope.set(key, value);
  }
  return scope.size ? `/transactions?${scope}` : "/transactions";
}

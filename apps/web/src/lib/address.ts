/** Keeps what a page is filtered by in its address, so that the filtered page can be shared and reloaded. */
export function keepInAddress(filters: Record<string, string>): void {
  const kept = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  const query = kept.toString();
  window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
}

/** One value of a page's address, whichever way it was written. */
export const oneOf = (value: string | string[] | undefined): string => (Array.isArray(value) ? value[0] : value) ?? "";

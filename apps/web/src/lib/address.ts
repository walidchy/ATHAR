/** Keeps what a page is filtered by in its address, so that the filtered page can be shared and reloaded. */
export function keepInAddress(filters: Record<string, string>): void {
  const kept = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  const query = kept.toString();
  window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
}

/** One value of a page's address, whichever way it was written. */
export const oneOf = (value: string | string[] | undefined): string => (Array.isArray(value) ? value[0] : value) ?? "";

/**
 * The router answers the back button only for the entries of the history it wrote itself, and an anchor of the page
 * ("#sources") makes one without it: coming back to such an entry changed the address and left the other page on
 * screen. So each of them is given the state of the page it belongs to. Returns the way to stop.
 */
export function keepAnchors(): () => void {
  const here = () => location.pathname + location.search;
  let page: { address: string; state: unknown } = { address: here(), state: history.state };
  const remember = () => {
    if (history.state) page = { address: here(), state: history.state };
  };
  const adopt = () => {
    if (!history.state && page.address === here()) history.replaceState(page.state, "");
  };
  addEventListener("click", remember, true);
  addEventListener("hashchange", adopt);
  return () => {
    removeEventListener("click", remember, true);
    removeEventListener("hashchange", adopt);
  };
}

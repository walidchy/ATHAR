/** "?a=1&b=2", or nothing at all: what is empty is left out. */
export function queryOf(shown: Record<string, string | null>): string {
  const kept = Object.entries(shown).filter((entry): entry is [string, string] => Boolean(entry[1]));
  return kept.length ? `?${new URLSearchParams(kept)}` : "";
}

/** One value of a page's address, whichever way it was written. */
export const oneOf = (value: string | string[] | undefined): string => (Array.isArray(value) ? value[0] : value) ?? "";

/**
 * Gives the page on screen another address without loading anything. Returns the way to call it off.
 *
 * The router has to hear of it, or the back button finds an entry it never wrote, changes the address
 * and leaves the wrong page on screen. It hears through a `replaceState` of its own, put in place once
 * the whole page is mounted, which is after the effects of what the page holds: hence the wait.
 */
export function writeAddress(address: string): () => void {
  const timer = setTimeout(() => {
    if (address !== location.pathname + location.search + location.hash) history.replaceState(null, "", address);
  });
  return () => clearTimeout(timer);
}

/** Keeps what a page shows in its address, so that it can be shared and reloaded as it is. */
export function keepInAddress(shown: Record<string, string | null>): () => void {
  const query = queryOf(shown);
  // a place on the page named after '#' is kept for as long as the page shows the same
  return writeAddress(location.pathname + query + (query === location.search ? location.hash : ""));
}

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

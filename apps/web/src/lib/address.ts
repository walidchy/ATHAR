/** "?a=1&b=2", or nothing at all: what is empty is left out. */
export function queryOf(shown: Record<string, string | null>): string {
  const kept = Object.entries(shown)
    .map(([name, value]): [string, string] => [name, value?.trim() ?? ""])
    .filter(([, value]) => value);
  return kept.length ? `?${new URLSearchParams(kept)}` : "";
}

/**
 * Gives the page on screen another address without loading anything. Returns the way to call it off.
 *
 * The router has to hear of it, or the back button finds an entry it never wrote, changes the address
 * and leaves the wrong page on screen. It hears through a `replaceState` of its own, put in place once
 * the whole page is mounted, which is after the effects of what the page holds: hence the wait.
 *
 * `address` belongs to one page. When somebody in a hurry has gone back to another one meanwhile, that
 * one keeps its own.
 */
export function writeAddress(address: string, written?: () => void): () => void {
  const timer = setTimeout(() => {
    const { pathname, search, hash } = location;
    if (address === pathname + search + hash || address.split(/[?#]/)[0] !== pathname) return;
    written?.();
    history.replaceState(null, "", address);
  });
  return () => clearTimeout(timer);
}

/** Keeps what a page shows in its address. A place on it named after '#' stays for as long as it shows the same. */
export const keepInAddress = (path: string, query: string, written?: () => void): (() => void) =>
  writeAddress(path + query + (query === location.search ? location.hash : ""), written);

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

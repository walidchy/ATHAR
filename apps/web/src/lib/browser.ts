import { useSyncExternalStore } from "react";

const unchanging = () => () => undefined;

/**
 * Something only the browser can tell, and that stays the same while the page is open. The page is
 * written without it, then drawn again once it is the browser's: `without` stands for it until then.
 */
export function useBrowser<T>(read: () => T, without: T): T {
  return useSyncExternalStore(unchanging, read, () => without);
}

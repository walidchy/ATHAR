"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { keepInAddress, queryOf } from "@/lib/address";

/**
 * What a page shows, kept in its address, so that it can be shared, reloaded and come back to as it is. The address
 * has the last word: a link to this same page changes what it shows. `read` says what an address asks for.
 */
export function useShown<T extends Record<string, string>>(
  read: (asked: Pick<URLSearchParams, "get">) => T,
): [T, (changes: Partial<T>) => void] {
  const path = usePathname();
  const asked = useSearchParams();
  const address = asked.toString();
  const [shown, setShown] = useState(() => read(asked));
  const [seen, setSeen] = useState(address);
  /** what this page wrote itself, until the router has heard of it */
  const [written, setWritten] = useState<readonly string[]>([]);
  if (address !== seen) {
    setSeen(address);
    // the router says our own writing back to us a little late, when more may have been typed: that is no news
    if (!written.includes(address)) setShown(read(asked));
    else if (`?${address}` === queryOf(shown) || !address) setWritten([]);
  }

  useEffect(() => {
    const query = queryOf(shown);
    return keepInAddress(path, query, () => setWritten((all) => [...all, query.slice(1)]));
  }, [path, shown]);

  return [shown, useCallback((changes) => setShown((now) => ({ ...now, ...changes })), [])];
}

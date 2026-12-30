"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "@/lib/format";

/**
 * A row of tabs that is swiped on a phone. When the page opens on a tab further along the row,
 * the row is brought to it, or the reader would not see where they are. Where the tabs change what
 * the same page shows, `at` names the one that is open, and the row follows it.
 */
export function TabRow({ className, at, children }: { className?: string; at?: string; children: ReactNode }) {
  const row = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const list = row.current;
    const current = list?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!list || !current || list.scrollWidth <= list.clientWidth) return;
    const box = list.getBoundingClientRect();
    const at = current.getBoundingClientRect();
    // only the row moves: scrollIntoView would move the page as well
    list.scrollLeft += at.left + at.width / 2 - (box.left + box.width / 2);
  }, [at]);
  return (
    <ul ref={row} className={cx("tabs", className)}>
      {children}
    </ul>
  );
}

"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";

/*
 * When someone goes back, the router shows the page it kept, as it was when it was opened. Once something has been
 * saved, that page may tell an old story: the exercise just passed is still to do. So the first page that opens after
 * a change is asked for again, and everything the router kept goes with it.
 */

let changed = false;
let opened = 0;
let ask: (() => void) | null = null;

/** Which page is open, as a number, so that an answer can tell whether its own page is still there. */
export const pageNow = () => opened;

/** Something was saved for a page. If another one is open by now, it was drawn without the change. */
export function noteChange(from: number) {
  changed = true;
  if (from !== opened) renew();
}

function renew() {
  if (!changed || !ask) return;
  changed = false;
  ask();
}

/** Keeps the pages up to date with what was saved. Once, around all of them. */
export function useFreshPages() {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    ask = () => router.refresh();
    return () => {
      ask = null;
    };
  }, [router]);
  useEffect(() => {
    opened++;
    renew();
  }, [pathname]);
}

/** What the server sent, for a page that changes it as it goes. When the server sends it again, that is the newer one. */
export function useServed<T>(served: T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState(served);
  const [last, setLast] = useState(served);
  if (last !== served) {
    setLast(served);
    setValue(served);
  }
  return [value, setValue];
}

/** The same for a field: what somebody has begun to write in it stays. */
export function useField<T extends string>(served: T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState(served);
  const [last, setLast] = useState(served);
  if (last !== served) {
    setLast(served);
    if (value === last) setValue(served);
  }
  return [value, setValue];
}

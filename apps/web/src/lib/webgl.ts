import { useSyncExternalStore } from "react";

/**
 * Whether this browser draws in three dimensions. It is trusted to, until a view is refused a drawing
 * surface; what one view found out holds for all of them.
 */
let refused = false;
const views = new Set<() => void>();

/** Said by a view that could not draw, or that lost its surface to a machine short of memory. */
export function refuseWebgl() {
  refused = true;
  views.forEach((changed) => changed());
}

const watch = (changed: () => void) => {
  views.add(changed);
  return () => void views.delete(changed);
};
export const useWebgl = () =>
  useSyncExternalStore(
    watch,
    () => !refused,
    () => true,
  );

/** Asks the browser outright, for a library that would fail on a page without a drawing surface. */
export function hasWebgl() {
  if (refused) return false;
  const canvas = document.createElement("canvas");
  return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
}

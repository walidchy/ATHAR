import type { ComponentProps } from "react";

/**
 * A button that keeps the focus when its own press switches it off: a browser takes the focus away from
 * a `disabled` one, and the keyboard is then nowhere. `busy`: it is working on what was asked. `off`:
 * nothing is left for it to do, like undo at the first move.
 */
export function Button({
  busy = false,
  off = false,
  onClick,
  ...rest
}: ComponentProps<"button"> & { busy?: boolean; off?: boolean }) {
  const still = busy || off;
  return (
    <button
      type="button"
      {...rest}
      aria-disabled={still || undefined}
      data-off={(off && !busy) || undefined}
      onClick={(event) => (still ? event.preventDefault() : onClick?.(event))}
    />
  );
}

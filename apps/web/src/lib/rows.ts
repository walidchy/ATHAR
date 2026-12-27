import type { CSSProperties } from "react";

/**
 * How many things stand side by side, for the styles that cut them into rows of the same length when they do not all
 * fit in one (`.starline-across`, `.frieze`). Left to itself a grid would put the last one alone in its row.
 */
export const rowsOf = (count: number) =>
  ({ "--n": count, "--half": Math.ceil(count / 2), "--third": Math.ceil(count / 3) }) as CSSProperties;

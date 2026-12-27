/**
 * The colours of the style sheet, for what cannot read one: a shader, a canvas, a picture saved to a file.
 * `tokens.test.ts` compares them with globals.css, so the two never drift apart. A drawing in the page
 * uses `var(--color-…)` instead.
 */
export const PAINT = {
  char: "#201b15",
  sand: "#e8cba1",
  ivory: "#f5efe4",
  terra: "#a65c39",
  green: "#27594d",
  gold: "#b58b50",
  saffron: "#d48e27",
  cobalt: "#1c4f9c",
  emerald: "#1b6a54",
  manganese: "#251c20",
  bone: "#ede4d0",
  pearl: "#dce5d5",
  joint: "#2b2219",
} as const;

/** The page itself, for the bar a browser draws around it. */
export const PAGE = { day: PAINT.ivory, night: "#17130f" } as const;

/** The plaster a wall is laid in, by day and by night. */
export const PLASTER = { day: "#efe5d3", night: "#1f1914" } as const;

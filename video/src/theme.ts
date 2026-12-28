/** The look of ATHAR, taken from the application and not copied: a colour changed there changes here. */
import "@fontsource-variable/kufam/index.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-500.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-600.css";
import { Easing } from "remotion";
import { PAINT, PLASTER } from "@/lib/paint";

export { PAINT, PLASTER };
export const FPS = 30;
export const DISPLAY = "'Kufam Variable', sans-serif";
export const TEXT = "'IBM Plex Sans', 'IBM Plex Sans Arabic', sans-serif";

/** Things arrive quickly and settle; things that travel start and end at rest. */
export const ARRIVE = Easing.bezier(0.16, 1, 0.3, 1);
export const TRAVEL = Easing.bezier(0.65, 0, 0.35, 1);

/** The corners of ATHAR are cut, not rounded: the shape of a piece of zellige. In Arabic it is the other two. */
export const cut = (size: number, mirrored = false) =>
  mirrored
    ? `polygon(0 0, calc(100% - ${size}px) 0, 100% ${size}px, 100% 100%, ${size}px 100%, 0 calc(100% - ${size}px))`
    : `polygon(${size}px 0, 100% 0, 100% calc(100% - ${size}px), calc(100% - ${size}px) 100%, 0 100%, 0 ${size}px)`;

/** An eight-pointed star: two equal squares, one turned by half a right angle. */
export const star = (radius: number, x = 0, y = 0, turn = -90) =>
  Array.from({ length: 16 }, (_, k) => {
    const r = k % 2 === 0 ? radius : radius * 0.76536686;
    const a = ((turn + k * 22.5) * Math.PI) / 180;
    return [x + r * Math.cos(a), y + r * Math.sin(a)] as const;
  });

export const points = (shape: readonly (readonly [number, number])[]) =>
  shape.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");

/** The walls of the film, laid with the application's own pattern. */
import { buildField, draftLines, hash, hexToLinear, PITCH, type Rgb, type WallTile } from "@/lib/wall/pattern";
import { PAINT, PLASTER } from "../theme";

export { PITCH };
export const lit = (name: keyof typeof PAINT): Rgb => hexToLinear(PAINT[name]);
export const NIGHT_PLASTER = hexToLinear(PLASTER.night);
export const DAY_PLASTER = hexToLinear(PLASTER.day);

const HEARTS = ["emerald", "saffron", "cobalt", "emerald", "terra", "cobalt", "saffron"] as const;

/** Eight-pointed stars as far as the camera sees, `reach` cells around the one in the middle. */
export function wallAround(reach: readonly [number, number], delay: (x: number, y: number) => number): WallTile[] {
  const [across, up] = reach;
  return buildField({
    cols: [-across, across],
    rows: [-up, up],
    style: (i, j) => ({
      heart: lit(i === 0 && j === 0 ? "emerald" : HEARTS[Math.floor(hash(i * 1.7 + 9, j * 2.3 + 4) * HEARTS.length)]),
      point: lit("ivory"),
      almond: lit("manganese"),
      saft: [lit("pearl"), lit("sand")],
    }),
    delay,
  });
}

export const isMiddle = (tile: WallTile) => tile.role === "heart" && tile.cell[0] === 0 && tile.cell[1] === 0;

const apart = (tile: WallTile, [i, j]: readonly [number, number]) => {
  const n = tile.verts.length;
  const [x, y] = tile.verts.reduce(([sx, sy], [vx, vy]) => [sx + vx / n, sy + vy / n], [0, 0]);
  return Math.hypot(x - i * PITCH, y - j * PITCH);
};
/** Whether a piece is one of the star of a cell. */
export const inStar = (tile: WallTile, cell: readonly [number, number]) => apart(tile, cell) < 1.75;
/** Whether it is, or leans on that star. */
export const touches = (tile: WallTile, cell: readonly [number, number]) => apart(tile, cell) < 0.62 * PITCH;

/** The pencil lines under the pieces of the same cells. */
export const draftAround = ([across, up]: readonly [number, number]) =>
  draftLines(
    Array.from({ length: (2 * across + 1) * (2 * up + 1) }, (_, k) => [
      (k % (2 * across + 1)) - across,
      Math.floor(k / (2 * across + 1)) - up,
    ]),
  );

/** What a loom does with a treadle: nothing here judges a cloth. */
import { PAINT } from "@/lib/paint";

export interface Pick {
  t: number;
  y: string;
}

/** One row per pick, one cell per warp thread: 1 where the warp is lifted over the weft. */
export const drawdown = (threading: readonly number[], tieup: readonly number[], picks: readonly Pick[]): number[][] =>
  picks.map((p) => threading.map((shaft) => ((tieup[p.t] ?? 0) >> shaft) & 1));

/** The shafts a treadle lifts, counted from 1 as weavers do. */
export const lifted = (mask: number, shafts: number): number[] =>
  Array.from({ length: shafts }, (_, s) => s)
    .filter((s) => (mask >> s) & 1)
    .map((s) => s + 1);

/** What the loom itself is made of: the warp thread, and the bed the cloth is woven on. */
export const WARP = "#75685a";
export const BED = "#c9bca4";

/** The cloth as a picture: upright bars are warp on top, lying bars are weft on top. First pick at the bottom. */
export function drawCloth(
  ctx: CanvasRenderingContext2D,
  rows: readonly (readonly number[])[],
  colours: readonly string[],
  cell = 18,
  background = PAINT.ivory,
) {
  const width = (rows[0]?.length ?? 0) * cell;
  const height = rows.length * cell;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  rows.forEach((row, r) => {
    const y = height - (r + 1) * cell;
    row.forEach((up, c) => {
      ctx.fillStyle = up ? WARP : colours[r];
      if (up) ctx.fillRect(c * cell + cell * 0.14, y, cell * 0.72, cell);
      else ctx.fillRect(c * cell, y + cell * 0.14, cell, cell * 0.72);
    });
  });
}

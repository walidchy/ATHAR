/**
 * What the plate of a pattern book shows: the finished piece, turned into as few paths as it can be drawn with.
 * A book is one page with some fifty of them, so a ring of pieces is one path, in hundredths of an edge.
 * A cloth is drawn by `clothLines` and cut wood by `portrait`, as everywhere else.
 */
import type { Stock } from "@/lib/joinery";
import { GLAZES, tilePolygon, type GlazeId, type ShapeId } from "@/lib/zellige/engine";

/** A panel, ring by ring from its centre: each piece is its shape, its place and its turn. */
export interface PanelPlate {
  rings: { glaze: GlazeId; pieces: [shape: ShapeId, x: number, y: number, turn: number][] }[];
}

/** A cloth from its first row: a word of 0 and 1 for each one, 1 where the warp is on top, and the colour of every thread. */
export interface ClothPlate {
  rows: string[];
  weft: string[];
  warp: string[];
}

/** A piece of joinery: every part in its place, with its tenons and its cuts. */
export interface WoodPlate {
  parts: Stock[];
}

export type Picture = PanelPlate | ClothPlate | WoodPlate;

/** Whether a panel is laid around one piece. Otherwise the pieces of its first ring meet at a point. */
export const hasHeart = (picture: Picture) => "rings" in picture && picture.rings[0]?.pieces.length === 1;

export interface PlateDrawing {
  /** how far the piece reaches from its centre: the circle a compass draws around it */
  reach: number;
  /** in the order they are made */
  layers: { d: string; fill: string }[];
}

const hundredths = (value: number) => Math.round(value * 100);
/** ".5" for 0.5: half of a drawing is noughts otherwise. */
const short = (value: number) => String(value / 100).replace(/^(-?)0\./, "$1.");

/** A closed outline. Each step is taken from a corner already rounded, so that the roundings never add up. */
function outline(corners: readonly (readonly [number, number])[]): string {
  const [first, ...rest] = corners.map(([x, y]) => [hundredths(x), hundredths(y)] as const);
  let [x, y] = first;
  const steps = rest.map(([toX, toY]) => {
    const step = `${short(toX - x)} ${short(toY - y)}`;
    [x, y] = [toX, toY];
    return step;
  });
  return `M${short(first[0])} ${short(first[1])}l${steps.join(" ")}z`;
}

export function plateDrawing(picture: PanelPlate): PlateDrawing {
  let reach = 0;
  const layers = picture.rings.map(({ glaze, pieces }) => ({
    fill: GLAZES[glaze].hex,
    d: pieces
      .map(([shape, x, y, r]) => {
        const corners = tilePolygon({ shape, x, y, r });
        for (const [cx, cy] of corners) reach = Math.max(reach, Math.hypot(cx, cy));
        // a bench draws y upwards, a picture draws it downwards
        return outline(corners.map(([cx, cy]) => [cx, -cy] as const));
      })
      .join(""),
  }));
  return { reach, layers };
}

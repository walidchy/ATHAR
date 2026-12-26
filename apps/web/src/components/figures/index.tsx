"use client";

import type { ComponentType } from "react";
import { Crossing, PointTwill, Stumble, Walking } from "./loom";
import { Closing, Diagonals, Moisture, Tenon } from "./wood";
import { Cell, Family, Khatam, Layers, Symmetry, Vertex } from "./zellige";

/** The figures a lesson can name. A lesson is written once; its figure is drawn here. */
const FIGURES: Record<string, ComponentType> = {
  khatam: Khatam,
  family: Family,
  vertex: Vertex,
  symmetry: Symmetry,
  layers: Layers,
  cell: Cell,
  moisture: Moisture,
  tenon: Tenon,
  diagonals: Diagonals,
  closing: Closing,
  crossing: Crossing,
  walking: Walking,
  stumble: Stumble,
  point: PointTwill,
};

export const FIGURE_NAMES = Object.keys(FIGURES);

/**
 * One figure of a lesson, with the sentence that says what to do with it. A name this version
 * does not know draws nothing: an instruction with no figure under it would only confuse.
 */
export function Figure({ name, caption }: { name: string; caption?: string }) {
  const Drawing = FIGURES[name];
  if (!Drawing) return null;
  return (
    <figure className="panel p-4 sm:p-5">
      {caption && <figcaption className="mb-4 text-[1.02rem] font-semibold">{caption}</figcaption>}
      <Drawing />
    </figure>
  );
}

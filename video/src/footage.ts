/** What `capture/film.mjs` left: the pictures of each shot, where the pointer was in them, and its marks. */
import { staticFile } from "remotion";
import type { Language } from "./language";

export const SHOTS = ["home", "atlas", "wheel", "joinery", "recording", "review", "graph", "mentor", "wall"] as const;
export type ShotName = (typeof SHOTS)[number];

export interface Shot {
  frames: number;
  marks: [number, string][];
  /** for every frame: x and y in the page, whether the button is down, and the shape the page gives the pointer */
  track: [number, number, number, string][];
}
export type Footage = Record<ShotName, Shot>;

/** The page as it was filmed. */
export const PAGE = { width: 1280, height: 720 };

export async function loadFootage(language: Language): Promise<Footage> {
  const read = async (name: ShotName) => {
    const answer = await fetch(staticFile(`footage/${language}/${name}.json`));
    if (!answer.ok) throw new Error(`the shot "${name}" is not filmed yet: run \`node capture/film.mjs ${language}\``);
    return [name, await answer.json()] as const;
  };
  return Object.fromEntries(await Promise.all(SHOTS.map(read))) as Footage;
}

/** The frame of a mark: `mark(wheel, "laid", 1)` is the second time a piece was laid. */
export function mark(shot: Shot, name: string, nth = 0): number {
  const all = shot.marks.filter(([, what]) => what === name);
  const found = all.at(nth);
  if (!found) throw new Error(`no mark "${name}" number ${nth}`);
  return found[0];
}

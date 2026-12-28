/** The wall of a craft, and what stays of it when nobody remembers: one star. It becomes the mark of ATHAR. */
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { hash } from "@/lib/wall/pattern";
import { NIGHT } from "@/lib/wall/renderer";
import { PHRASES } from "../Captions";
import { FPS, PAINT } from "../theme";
import { useFormat } from "../format";
import { type Language, useLanguage } from "../language";
import { arrive, between, mix, path, type V3 } from "../motion";
import { Hear } from "../Sound";
import { draftAround, isMiddle, NIGHT_PLASTER, PITCH, wallAround } from "../wall/fields";
import { type FilmWall, type Moment, onScreen } from "../wall/FilmWall";
import { mark } from "../wall/mark";
import { Wall } from "../wall/Wall";
import { Wordmark } from "../Wordmark";

const REACH = [7, 5] as const;
/** The first piece comes loose as the question is asked, the last ones on the word "disappear". */
const LOOSE = 92;
const SPREAD = 2.7;

const far = Math.hypot(REACH[0] + 0.5, REACH[1] + 0.5) * PITCH;
// the edges go first; what is nearest to the middle holds on longest
const field = wallAround(REACH, (x, y) => {
  const near = 1 - Math.hypot(x, y) / far;
  return Math.max(0, Math.min(1, near * 0.86 + (hash(x * 3.3, y * 1.9) - 0.5) * 0.3));
});
const middle = field.find(isMiddle)!;
const RADIUS = Math.max(...middle.verts.map(([x, y]) => Math.hypot(x, y)));
const parts = mark(RADIUS);

function lay(wall: FilmWall) {
  wall.lay(
    "wall",
    field.filter((tile) => tile !== middle),
  );
  wall.lay("star", [middle]);
  for (const { name, tile } of parts) wall.lay(name, [tile], { joint: 0 });
  wall.draft(draftAround(REACH));
}

const EYE = [
  { at: 0, x: -2.7, y: -3.9, z: 2.7, ax: 0.5, ay: 0.5, lens: 0.085 },
  { at: 84, x: 0.6, y: -4.6, z: 4.6, ax: 0.5, ay: 0.2, lens: 0.075 },
  { at: 190, x: 1.2, y: -9, z: 31, ax: 0, ay: 0, lens: 0.1 },
  { at: 236, x: 0.4, y: -4, z: 23, ax: 0, ay: 0, lens: 0.08 },
  { at: 286, x: 0, y: -0.92, z: 11, ax: 0, ay: -0.92, lens: 0.02 },
];
const LAMP = [
  { at: 0, x: 2.6, y: 3.9, z: 2.5, power: 1 },
  { at: 34, x: 0.2, y: 2.3, z: 2.6, power: 1 },
  { at: 84, x: 2.7, y: 1.6, z: 3.1, power: 1 },
  { at: 150, x: 3.4, y: 3.2, z: 7.5, power: 1.25 },
  { at: 215, x: -1.2, y: 2.4, z: 5, power: 0.95 },
  { at: 286, x: -2.2, y: 2.8, z: 5.4, power: 1.05 },
];

const TURN = 262;

function at(frame: number): Moment {
  const eye = path(EYE, frame);
  const lamp = path(LAMP, frame);
  // a flame is never quite still
  const flame = 1 + 0.025 * Math.sin(frame * 0.41) + 0.018 * Math.sin(frame * 0.93 + 1);
  const over = between(frame, TURN, TURN + 22);
  const set = between(frame, TURN + 16, TURN + 26);
  const props: Moment["props"] =
    frame < TURN
      ? [{ mesh: "star", at: [0, 0, 0], turn: 0, axis: [1, 0, 0], size: 1 }]
      : parts.flatMap(({ name, at: [x, y] }) => {
          if (name === "point" && set <= 0) return [];
          const place: V3 =
            name === "raw"
              ? [x, y, 0.07 * over + 0.75 * Math.sin(Math.PI * over)]
              : name === "point"
                ? [0, 0, 0.05 + mix(1.6, 0, set)]
                : [x, y, 0];
          return [
            { mesh: name, at: place, turn: name === "raw" ? Math.PI * over : 0, axis: [-1, 1, 0] as V3, size: 1 },
          ];
        });
  return {
    eye: [eye.x, eye.y, eye.z],
    aim: [eye.ax, eye.ay, 0],
    view: 0.6,
    lens: eye.lens,
    mood: NIGHT,
    lamp: [lamp.x, lamp.y, lamp.z],
    power: lamp.power * flame,
    exposure: mix(1.15, 1, between(frame, 0, 40)),
    edge: 0.55,
    ink: 1,
    fall: (frame - LOOSE) / FPS,
    spread: SPREAD,
    props,
  };
}

/** Where the mark stands when the scene is over: the next one opens through it. */
export const markOnScreen = (width: number, height: number) => {
  const { x, y, unit } = onScreen(at(345), [0, 0, 0], width, height);
  return { x, y, radius: RADIUS * unit };
};

/** The frame at which it is named: the last word of the line that introduces it. */
const named = (language: Language) => PHRASES[language].find(({ line }) => line === "2a")!.words.at(-1)!.from * FPS;

export function Opening() {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const { tall } = useFormat();
  const language = useLanguage();
  const { x, y, radius } = markOnScreen(width, height);
  const come = arrive(frame, named(language) - 3, 20);
  return (
    <AbsoluteFill>
      <Wall plaster={NIGHT_PLASTER} lay={lay} at={at} exposures={24} />
      <div
        style={{
          position: "absolute",
          left: x,
          top: y + radius + (tall ? 74 : 56),
          translate: `-50% ${(1 - come) * 30}px`,
          opacity: come,
        }}
      >
        <Wordmark size={tall ? 168 : 150} ink={PAINT.ivory} soft={PAINT.sand} />
      </div>
      <Hear at={LOOSE - 4} what="fall" loud={0.55} />
      <Hear at={TURN + 20} what="clay-2" loud={0.6} />
    </AbsoluteFill>
  );
}

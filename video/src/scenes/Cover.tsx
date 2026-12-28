/** The picture that stands for the film before it plays: the wall is going, the name stays. */
import { AbsoluteFill, useVideoConfig } from "remotion";
import { hash } from "@/lib/wall/pattern";
import { NIGHT } from "@/lib/wall/renderer";
import { type Language, Spoken, useMirrored, useWords } from "../language";
import { PAINT, TEXT } from "../theme";
import { draftAround, NIGHT_PLASTER, PITCH, wallAround } from "../wall/fields";
import { type FilmWall, type Moment, onScreen } from "../wall/FilmWall";
import { mark } from "../wall/mark";
import { Wall } from "../wall/Wall";
import { Wordmark } from "../Wordmark";

const REACH = [7, 4] as const;
const width = REACH[0] * PITCH;
const RADIUS = 3.3;

/** The name stands where a line starts, and the wall goes from there, a piece at a time. `side` is -1 for Arabic. */
const field = (side: number) =>
  wallAround(REACH, (x, y) =>
    Math.max(0, Math.min(1, (side * x + width) / (2 * width) + (hash(x * 3.3, y * 1.9) - 0.5) * 0.12)),
  );
const place = (side: number) => [-12.7 * side, 3.6] as const;

const moment = (side: number): Moment => ({
  eye: [-2.4 * side, -7.5, 30],
  aim: [-0.6 * side, -0.2, 0],
  view: 0.6,
  lens: 0.09,
  mood: NIGHT,
  lamp: [5.2 * side, 3.3, 7.6],
  power: 2,
  exposure: 1.05,
  edge: 0.3,
  ink: 1,
  fall: 18.2,
  spread: 28,
  props: mark(RADIUS).map(({ name, at: [x, y] }) => ({
    mesh: name,
    at: [place(side)[0] + x, place(side)[1] + y, name === "raw" ? 0.07 : name === "point" ? 0.05 : 0],
    turn: name === "raw" ? Math.PI : 0,
    axis: [-1, 1, 0],
    size: 1,
  })),
});

function Picture() {
  const { width: across, height } = useVideoConfig();
  const mirrored = useMirrored();
  const { mission } = useWords();
  const side = mirrored ? -1 : 1;
  const seen = moment(side);
  const { x, y, unit } = onScreen(seen, [...place(side), 0], across, height);
  const lay = (wall: FilmWall) => {
    wall.lay("wall", field(side));
    for (const { name, tile } of mark(RADIUS)) wall.lay(name, [tile], { joint: 0 });
    wall.draft(draftAround(REACH));
  };
  return (
    <AbsoluteFill>
      <Wall plaster={NIGHT_PLASTER} lay={lay} at={() => seen} exposures={64} />
      <div
        style={{
          position: "absolute",
          insetInlineStart: (mirrored ? across - x : x) - RADIUS * unit,
          top: y + RADIUS * unit + 44,
          color: PAINT.ivory,
        }}
      >
        <Wordmark size={178} ink={PAINT.ivory} soft={PAINT.sand} />
        <div style={{ marginTop: 32, font: `500 66px/1.24 ${TEXT}` }}>
          {mission[0]}
          <br />
          {mission[1]}
        </div>
      </div>
    </AbsoluteFill>
  );
}

export const Cover = ({ language }: { language: Language }) => (
  <Spoken language={language}>
    <Picture />
  </Spoken>
);

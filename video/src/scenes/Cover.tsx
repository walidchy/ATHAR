/** The picture that stands for the film before it plays: the wall is going, the name stays. */
import { AbsoluteFill, useVideoConfig } from "remotion";
import { hash } from "@/lib/wall/pattern";
import { NIGHT } from "@/lib/wall/renderer";
import { PAINT, TEXT } from "../theme";
import { draftAround, NIGHT_PLASTER, PITCH, wallAround } from "../wall/fields";
import { type FilmWall, type Moment, onScreen } from "../wall/FilmWall";
import { mark } from "../wall/mark";
import { Wall } from "../wall/Wall";
import { Wordmark } from "../Wordmark";

const REACH = [7, 4] as const;
const width = REACH[0] * PITCH;
/** From the left to the right of the wall, a piece at a time. */
const field = wallAround(REACH, (x, y) =>
  Math.max(0, Math.min(1, (x + width) / (2 * width) + (hash(x * 3.3, y * 1.9) - 0.5) * 0.12)),
);
const RADIUS = 3.3;
const MARK = [-12.7, 3.6] as const;

function lay(wall: FilmWall) {
  wall.lay("wall", field);
  for (const { name, tile } of mark(RADIUS)) wall.lay(name, [tile], { joint: 0 });
  wall.draft(draftAround(REACH));
}

const moment: Moment = {
  eye: [-2.4, -7.5, 30],
  aim: [-0.6, -0.2, 0],
  view: 0.6,
  lens: 0.09,
  mood: NIGHT,
  lamp: [5.2, 3.3, 7.6],
  power: 2,
  exposure: 1.05,
  edge: 0.3,
  ink: 1,
  fall: 18.2,
  spread: 28,
  props: mark(RADIUS).map(({ name, at: [x, y] }) => ({
    mesh: name,
    at: [MARK[0] + x, MARK[1] + y, name === "raw" ? 0.07 : name === "point" ? 0.05 : 0],
    turn: name === "raw" ? Math.PI : 0,
    axis: [-1, 1, 0],
    size: 1,
  })),
};

export function Cover() {
  const { width: across, height } = useVideoConfig();
  const { x, y, unit } = onScreen(moment, [MARK[0], MARK[1], 0], across, height);
  return (
    <AbsoluteFill>
      <Wall plaster={NIGHT_PLASTER} lay={lay} at={() => moment} exposures={64} />
      <div style={{ position: "absolute", left: x - RADIUS * unit, top: y + RADIUS * unit + 44, color: PAINT.ivory }}>
        <Wordmark size={178} ink={PAINT.ivory} soft={PAINT.sand} />
        <div style={{ marginTop: 32, font: `500 66px/1.24 ${TEXT}` }}>
          Preserve knowledge.
          <br />
          Empower generations.
        </div>
      </div>
    </AbsoluteFill>
  );
}

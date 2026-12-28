/**
 * What is not built yet, as ATHAR shows what nobody has recorded yet: stars of raw clay on a drawing. Then the pieces
 * that fell at the start come home, and the four raw ones keep their place in the wall.
 */
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { hash } from "@/lib/wall/pattern";
import { draftLines } from "@/lib/wall/pattern";
import { DAY } from "@/lib/wall/renderer";
import { PHRASES } from "../Captions";
import { useFormat } from "../format";
import { type Language, useLanguage, useMirrored, useWords } from "../language";
import { arrive, between, mix, path } from "../motion";
import { DISPLAY, FPS, PAINT, TEXT } from "../theme";
import { DAY_PLASTER, inStar, PITCH, touches, wallAround } from "../wall/fields";
import { type FilmWall, type Moment, onScreen } from "../wall/FilmWall";
import { mark } from "../wall/mark";
import { Wall } from "../wall/Wall";
import { Wordmark } from "../Wordmark";

type Cell = readonly [number, number];

/** One raw star a beat. */
const SET = [12, 32, 52, 72];
/** The labels leave, the pieces come home, the last of them on the last chord. */
const LEAVE = 164;
const HOME = 240;
const MARK = 2.2;

/** The raw stars in the order they are set, which is the order they are read in. */
const shape = (tall: boolean, mirrored: boolean) => {
  const cells: Cell[] = tall
    ? [
        [-1, -3],
        [1, -3],
        [-1, -5],
        [1, -5],
      ]
    : [
        [-3, -2],
        [-1, -2],
        [1, -2],
        [3, -2],
      ];
  const next = cells.map(([i, j]): Cell => [mirrored ? -i : i, j]);
  const [across, up] = tall ? [2, 2] : [3, 1];
  const open = Array.from({ length: (2 * across + 1) * (2 * up + 1) }, (_, k): Cell => [
    (k % (2 * across + 1)) - across,
    Math.floor(k / (2 * across + 1)) - up,
  ]);
  const drawn = [...new Set(next.map(([, j]) => j))].flatMap((j) =>
    [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i): Cell => [i, j]),
  );
  return { next, open, drawn };
};

/** Pieces nearest to the name come home first, the edges of the wall last. */
const REACH = [8, 6] as const;
const far = Math.hypot(...REACH) * PITCH;
const LAST = 1.7;
/** The raw stars are set long before: their turn is counted from the same clock. */
const early = (n: number) => 6 + (SET[3] - SET[n]) / FPS;

function field(tall: boolean, mirrored: boolean) {
  const { next, open } = shape(tall, mirrored);
  return wallAround(REACH, (x, y) => {
    const near = 1 - Math.hypot(x, y) / far;
    return LAST * Math.max(0, Math.min(1, near * 0.9 + (hash(x * 2.1, y * 4.7) - 0.5) * 0.35));
  })
    .filter((tile) => !open.some((cell) => touches(tile, cell)))
    .map((tile) => {
      const n = next.findIndex((cell) => inStar(tile, cell));
      return n < 0 ? tile : { ...tile, raw: true, delay: early(n) };
    });
}

/** The clock of the fall, run backwards: 0 when the last piece is home. */
const clock = (frame: number) => (frame < 100 ? Math.max(6, 6 + (SET[3] - frame) / FPS) : (HOME - frame) / FPS);

function moment(frame: number, tall: boolean): Moment {
  const eye = path(
    tall
      ? [
          { at: 0, y: -18.6, z: 41 },
          { at: 146, y: -18.6, z: 38.5 },
          { at: 236, y: 0, z: 59 },
          { at: 380, y: 0, z: 56.5 },
        ]
      : [
          { at: 0, y: -7.9, z: 37.5 },
          { at: 146, y: -7.9, z: 35 },
          { at: 236, y: 0, z: 43.6 },
          { at: 380, y: 0, z: 41.8 },
        ],
    frame,
  );
  // once the wall is whole a light passes over the glaze
  const pass = between(frame, HOME - 30, HOME + 100);
  const come = arrive(frame, 182, 22);
  return {
    eye: [0, eye.y, eye.z],
    aim: [0, eye.y, 0],
    view: 0.6,
    lens: 0.05,
    mood: DAY,
    lamp: [mix(-26, 26, pass), eye.y + 9, 9],
    power: 1.7,
    exposure: 1,
    edge: 0.16,
    // the drawing is rubbed out once the pieces are back
    ink: 1 - between(frame, 170, 230),
    fall: clock(frame),
    spread: 1,
    props:
      frame < 180
        ? []
        : mark(MARK).map(({ name, at: [x, y] }) => ({
            mesh: name,
            at: [
              x,
              y + (tall ? 8 : 5),
              (name === "point" ? 0.05 : 0) + (name === "raw" ? 0.07 : 0) + (1 - come) * 5,
            ] as const,
            turn: name === "raw" ? Math.PI : 0,
            axis: [-1, 1, 0] as const,
            size: 1,
          })),
  };
}

function Next({ frame, tall }: { frame: number; tall: boolean }) {
  const { width, height } = useVideoConfig();
  const mirrored = useMirrored();
  const words = useWords().next;
  const seen = moment(frame, tall);
  const gone = between(frame, LEAVE, LEAVE + 14);
  if (gone >= 1) return null;
  const { next } = shape(tall, mirrored);
  const title = arrive(frame, 14, 18);
  return (
    <AbsoluteFill style={{ color: PAINT.char, opacity: 1 - gone }}>
      <div
        style={{
          position: "absolute",
          insetInline: 0,
          top: tall ? 84 : 170,
          textAlign: "center",
          opacity: title,
          translate: `0 ${(1 - title) * 26}px`,
        }}
      >
        <div style={{ font: `700 ${tall ? 112 : 118}px/1.05 ${DISPLAY}` }}>{words.title}</div>
        <div style={{ marginTop: 14, font: `500 ${tall ? 44 : 42}px/1.3 ${TEXT}` }}>{words.note}</div>
      </div>
      {next.map(([i, j], n) => {
        const { x, y } = onScreen(seen, [i * PITCH, j * PITCH - 2.62, 0], width, height);
        const come = arrive(frame, SET[n] + 2, 14);
        const wide = tall ? 480 : 430;
        return (
          <div
            key={n}
            style={{
              position: "absolute",
              left: x - wide / 2,
              top: y,
              width: wide,
              textAlign: "center",
              textWrap: "balance",
              font: `600 ${tall ? 46 : 41}px/1.16 ${DISPLAY}`,
              opacity: come,
              translate: `0 ${(1 - come) * 14}px`,
            }}
          >
            {words.parts[n]}
          </div>
        );
      })}
    </AbsoluteFill>
  );
}

/** The frames of this scene at which the two halves of the last line are said. */
const said = (language: Language, from: number) =>
  PHRASES[language].filter(({ line }) => line === "6").map((phrase) => phrase.words[0].from * FPS - from);

function EndCard({ frame, tall, from }: { frame: number; tall: boolean; from: number }) {
  const { width, height } = useVideoConfig();
  const seen = moment(frame, tall);
  const { x, y, unit } = onScreen(seen, [0, tall ? 4.9 : 2.2, 0], width, height);
  const still = onScreen(moment(236, tall), [0, 0, 0], width, height).unit;
  const language = useLanguage();
  const words = useWords();
  const [first, second] = said(language, from);
  const show = (at: number) => {
    const come = arrive(frame, at, 16);
    return { opacity: come, translate: `0 ${(1 - come) * 18}px` };
  };
  const soft = `color-mix(in srgb, ${PAINT.char} 66%, transparent)`;
  if (frame < 180) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        whiteSpace: "nowrap",
        color: PAINT.char,
        // the words are painted on the wall: they come closer with it
        scale: String(unit / still),
        transformOrigin: "0 0",
      }}
    >
      <div style={show(184)}>
        <Wordmark size={tall ? 148 : 116} ink={PAINT.char} soft={PAINT.terra} />
      </div>
      <div
        style={{
          marginTop: tall ? 30 : 22,
          display: "flex",
          flexDirection: tall ? "column" : "row",
          alignItems: "center",
          gap: tall ? 0 : 14,
          font: `500 ${tall ? 62 : 50}px/1.3 ${TEXT}`,
        }}
      >
        <span style={show(first - 2)}>{words.mission[0]}</span>
        <span style={show(second - 2)}>{words.mission[1]}</span>
      </div>
      <div
        style={{
          marginTop: tall ? 40 : 26,
          textAlign: "center",
          font: `400 ${tall ? 44 : 38}px/1.36 ${TEXT}`,
          ...show(HOME + 14),
        }}
      >
        <div style={{ color: soft }}>{words.author}</div>
        <div style={{ fontWeight: 600 }}>walidchyboub.com</div>
        <div style={{ marginTop: tall ? 22 : 8, fontSize: tall ? 32 : 26, color: soft }}>{words.voice}</div>
      </div>
    </div>
  );
}

export function Future({ from }: { from: number }) {
  const frame = useCurrentFrame();
  const { tall } = useFormat();
  const mirrored = useMirrored();
  const lay = (wall: FilmWall) => {
    wall.lay("wall", field(tall, mirrored));
    for (const { name, tile } of mark(MARK)) wall.lay(name, [tile], { joint: 0 });
    wall.draft(draftLines(shape(tall, mirrored).drawn));
  };
  return (
    <AbsoluteFill>
      <Wall plaster={DAY_PLASTER} lay={lay} at={(at) => moment(at, tall)} exposures={16} />
      <Next frame={frame} tall={tall} />
      <EndCard frame={frame} tall={tall} from={from} />
    </AbsoluteFill>
  );
}

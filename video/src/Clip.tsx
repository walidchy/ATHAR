/** A shot of the application, seen by a camera that comes closer, with the pointer of whoever is using it. */
import type { ReactNode } from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { PAGE, type Footage, type ShotName } from "./footage";
import { useFormat } from "./format";
import { mix, pace, path } from "./motion";
import { PAINT } from "./theme";

/** Where the camera is at a frame of the clip: the middle of what it sees and how much of the page's width. */
export interface View {
  at: number;
  x: number;
  y: number;
  w: number;
  /** on a phone the same place is framed again when the wide one does not fit */
  tall?: Partial<Pick<View, "x" | "y" | "w">>;
}

function useCamera(views: readonly View[], frame: number) {
  const { tall, stage } = useFormat();
  const shape = stage.width / stage.height;
  const keys = views.map(({ at, x, y, w, tall: own }) => {
    // the same height of the page is kept on both, so that nothing gets smaller on the narrower one
    const width = tall ? (own?.w ?? Math.min(w * (9 / 16) * shape, PAGE.width)) : w;
    const height = width / shape;
    const hold = (value: number, half: number, size: number) =>
      half * 2 >= size ? size / 2 : Math.max(half, Math.min(size - half, value));
    return {
      at,
      x: hold((tall ? own?.x : undefined) ?? x, width / 2, PAGE.width),
      y: hold((tall ? own?.y : undefined) ?? y, height / 2, PAGE.height),
      // widths are compared as distances are: a step from 400 to 800 looks as long as one from 800 to 1600
      w: Math.log(width),
    };
  });
  const { x, y, w } = keys.length > 1 ? path(keys, frame) : keys[0];
  const scale = stage.width / Math.exp(w);
  return { scale, left: stage.width / 2 - x * scale, top: stage.height / 2 - y * scale };
}

/** Drawn by the film, so that it stays sharp however close the camera comes. */
function Pointer({
  x,
  y,
  pressed,
  since,
  size,
}: {
  x: number;
  y: number;
  pressed: boolean;
  since: number;
  size: number;
}) {
  const ring = Math.min(1, since / 14);
  return (
    <>
      {since < 14 && (
        <div
          style={{
            position: "absolute",
            left: x,
            top: y,
            width: size * mix(0.5, 2, ring),
            height: size * mix(0.5, 2, ring),
            translate: "-50% -50%",
            borderRadius: "50%",
            border: `${size * 0.07}px solid ${PAINT.saffron}`,
            opacity: 1 - ring,
          }}
        />
      )}
      <svg
        viewBox="-2 -2 22 30"
        style={{
          position: "absolute",
          left: x,
          top: y,
          height: size,
          overflow: "visible",
          // the point of the arrow is the point of the hand
          translate: `${(-size * 2) / 30}px ${(-size * 2) / 30}px`,
          scale: pressed ? "0.9" : "1",
          transformOrigin: "0 0",
          filter: "drop-shadow(0 2px 5px rgb(0 0 0 / 0.45))",
        }}
      >
        <path
          d="M0 0V21.5L5.2 16.6 8.6 24.6 12.4 23 9.1 15.2H16.2Z"
          fill={PAINT.ivory}
          stroke={PAINT.char}
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      </svg>
    </>
  );
}

export function Clip({
  name,
  footage,
  cut,
  views,
  pointer = true,
  children,
}: {
  name: ShotName;
  footage: Footage;
  /** which frame of the footage is seen at which frame of the clip */
  cut: readonly (readonly [number, number])[];
  views: readonly View[];
  pointer?: boolean;
  /** drawn over the page, in the numbers of the page */
  children?: ReactNode;
}) {
  const frame = useCurrentFrame();
  const { tall, stage } = useFormat();
  const shot = footage[name];
  const seen = Math.max(0, Math.min(shot.frames - 1, Math.round(pace(cut, frame))));
  const { scale, left, top } = useCamera(views, frame);
  // the track starts with the first frame that was filmed
  const [x, y, down] = shot.track[seen];
  let since = 0;
  while (since < 99 && seen - since >= 0 && !(shot.track[seen - since][2] && !shot.track[seen - since - 1]?.[2]))
    since++;
  return (
    <div
      style={{
        position: "absolute",
        left: stage.x,
        top: stage.y,
        width: stage.width,
        height: stage.height,
        overflow: "hidden",
      }}
    >
      <div style={{ position: "absolute", left, top, width: PAGE.width * scale, height: PAGE.height * scale }}>
        <Sequence from={frame} layout="none">
          <OffthreadVideo
            src={staticFile(`footage/${name}.mp4`)}
            trimBefore={seen}
            muted
            style={{ position: "absolute", width: "100%", height: "100%" }}
          />
        </Sequence>
        <AbsoluteFill style={{ transformOrigin: "0 0", width: PAGE.width, height: PAGE.height, scale: String(scale) }}>
          {children}
        </AbsoluteFill>
      </div>
      {pointer && (
        <Pointer x={left + x * scale} y={top + y * scale} pressed={down === 1} since={since} size={tall ? 56 : 46} />
      )}
    </div>
  );
}

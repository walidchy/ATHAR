/** A shot of the application, seen by a camera that comes closer, with the pointer of whoever is using it. */
import type { ReactNode } from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { PAGE, type Footage, type ShotName } from "./footage";
import { type Format, useFormat } from "./format";
import { useLanguage, useMirrored } from "./language";
import { mix, pace, path } from "./motion";
import { PAINT } from "./theme";

/** A part of the page: its middle, and how much of the page's width is seen. */
interface Place {
  x: number;
  y: number;
  w: number;
}

/** Where the camera is at a frame of the clip. The numbers are those of a page read from the left. */
export interface View extends Place {
  at: number;
  /** on a phone the same place is framed again when the wide one does not fit */
  tall?: Partial<Place>;
  /**
   * An Arabic page is the others seen in a mirror, and so is the camera. What keeps its own left and right, as a bench
   * does, is framed again here, in the numbers of the Arabic page.
   */
  ar?: Partial<Place> & { tall?: Partial<Place> };
}

/** The place a view shows in one format and one language, in the numbers of the page that was filmed. */
function framed({ x, y, w, tall, ar }: View, { tall: narrow, stage }: Format, mirrored: boolean): Place {
  const own = mirrored ? ar : undefined;
  const across = (value: number) => (mirrored ? PAGE.width - value : value);
  const wide = { x: own?.x ?? across(x), y: own?.y ?? y, w: own?.w ?? w };
  if (!narrow) return wide;
  return {
    x: own?.tall?.x ?? own?.x ?? across(tall?.x ?? x),
    y: own?.tall?.y ?? tall?.y ?? wide.y,
    // the same height of the page is kept on both, so that nothing gets smaller on the narrower one
    w: own?.tall?.w ?? tall?.w ?? Math.min((wide.w * (9 / 16) * stage.width) / stage.height, PAGE.width),
  };
}

function useCamera(views: readonly View[], frame: number) {
  const format = useFormat();
  const { stage } = format;
  const mirrored = useMirrored();
  const shape = stage.width / stage.height;
  const keys = views.map((view) => {
    const { x, y, w } = framed(view, format, mirrored);
    const hold = (value: number, half: number, size: number) =>
      half * 2 >= size ? size / 2 : Math.max(half, Math.min(size - half, value));
    return {
      at: view.at,
      x: hold(x, w / 2, PAGE.width),
      y: hold(y, w / shape / 2, PAGE.height),
      // widths are compared as distances are: a step from 400 to 800 looks as long as one from 800 to 1600
      w: Math.log(w),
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
  const language = useLanguage();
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
            src={staticFile(`footage/${language}/${name}.mp4`)}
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

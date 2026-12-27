import { useLayoutEffect, useRef } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import type { Rgb } from "@/lib/wall/pattern";
import { FilmWall, type Moment } from "./FilmWall";

/**
 * A wall filmed for as long as it is on screen. `lay` puts the pieces up once; `at` says where everything is at a
 * frame of the scene, which may be a fraction of one: the shutter of the camera stays open for half a frame.
 */
export function Wall({
  plaster,
  lay,
  at,
  exposures = 20,
}: {
  plaster: Rgb;
  lay: (wall: FilmWall) => void;
  at: (frame: number) => Moment;
  exposures?: number;
}) {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const canvas = useRef<HTMLCanvasElement>(null);
  const wall = useRef<FilmWall | null>(null);
  useLayoutEffect(() => {
    if (!wall.current) {
      wall.current = new FilmWall(canvas.current!, plaster);
      lay(wall.current);
    }
    wall.current.render((open) => at(frame + open / 2), exposures, frame);
  });
  return <canvas ref={canvas} width={width} height={height} style={{ position: "absolute", inset: 0 }} />;
}

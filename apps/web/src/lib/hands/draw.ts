/**
 * What is drawn over the picture of the camera: a hand laid in zellige over the learner's own, the way it was asked to
 * go, and the way it went. Everything is given in heights of the picture; `size` is that height in pixels.
 */
import type { Point } from "@/lib/gesture";
import { middleOf, type Hand, type Spot } from "@/lib/hands/hand";
import { starAt, tilesOf } from "@/lib/hands/tiles";
import { PAINT } from "@/lib/paint";

/** The two glazes of the craft, read from its page. */
export interface Glaze {
  one: string;
  two: string;
}

type Pen = CanvasRenderingContext2D;

/** Between two points of a trace, more than this is a moment when the hand was out of sight. */
const BLIND = 300;
/** For how long the way the hand has just gone stays bright. */
const TAIL = 900;

const shape = (g: Pen, points: readonly Spot[], size: number) => {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x * size, y * size) : g.moveTo(x * size, y * size)));
  g.closePath();
};

/** The hand, cut into tiles. `pencil` only draws where they would lie. */
export function drawHand(g: Pen, hand: Hand, size: number, glaze: Glaze, pencil = false) {
  const palm = hand.palm * size;
  const fills = { ...glaze, bone: PAINT.bone };
  g.save();
  g.lineJoin = "round";
  if (pencil) {
    g.globalAlpha = 0.8;
    g.strokeStyle = PAINT.ivory;
    g.lineWidth = Math.max(1, palm * 0.02);
  } else {
    g.strokeStyle = PAINT.joint;
    g.lineWidth = Math.max(1.2, palm * 0.045);
  }
  for (const tile of tilesOf(hand)) {
    shape(g, tile.points, size);
    if (!pencil) {
      g.fillStyle = fills[tile.glaze];
      g.fill();
    }
    g.stroke();
  }
  g.restore();
}

/** The point of the hand that is followed. */
export function drawMark(g: Pen, spot: Spot, size: number, radius = 0.024) {
  g.save();
  g.fillStyle = PAINT.ivory;
  g.strokeStyle = PAINT.joint;
  g.lineWidth = Math.max(1, size * 0.0035);
  shape(g, starAt(spot, radius), size);
  g.fill();
  g.stroke();
  g.restore();
}

export const drawMarkOf = (g: Pen, hand: Hand, size: number) => drawMark(g, middleOf(hand), size);

/** The line that was asked for, in pencil, with a lozenge at each end. */
export function drawPath(g: Pen, path: readonly Spot[], size: number) {
  g.save();
  g.strokeStyle = g.fillStyle = PAINT.ivory;
  g.globalAlpha = 0.75;
  g.lineWidth = Math.max(1.2, size * 0.004);
  g.setLineDash([size * 0.016, size * 0.013]);
  g.beginPath();
  path.forEach(([x, y], i) => (i ? g.lineTo(x * size, y * size) : g.moveTo(x * size, y * size)));
  g.stroke();
  g.setLineDash([]);
  for (const end of path.length > 2 ? path.slice(0, 1) : path) {
    shape(g, starAt(end, 0.013, 2, 1), size);
    g.fill();
  }
  g.restore();
}

/** Where the hand went. While it moves, what it has just done is bright and the rest stays behind it, faint. */
export function drawTrace(g: Pen, trace: readonly Point[], size: number, moving: boolean) {
  if (trace.length < 2) return;
  const now = trace[trace.length - 1][0];
  const line = (from: number, colour: string, alpha: number, width: number) => {
    g.strokeStyle = colour;
    g.globalAlpha = alpha;
    g.lineWidth = Math.max(1, width * size);
    g.beginPath();
    for (let i = Math.max(1, from); i < trace.length; i++) {
      const [before, point] = [trace[i - 1], trace[i]];
      if (point[0] - before[0] > BLIND) continue;
      g.moveTo(before[1] * size, before[2] * size);
      g.lineTo(point[1] * size, point[2] * size);
    }
    g.stroke();
  };
  g.save();
  g.lineCap = "round";
  line(1, moving ? PAINT.ivory : PAINT.saffron, moving ? 0.3 : 0.62, 0.0042);
  if (moving) {
    const recent = trace.findIndex((point) => now - point[0] < TAIL);
    line(recent, PAINT.saffron, 1, 0.009);
  }
  g.restore();
}

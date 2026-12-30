/** Where a hand is in a picture, in parts of the picture, how far it leans, in radians, and how far it has closed. */
export interface Pose {
  x: number;
  y: number;
  tilt?: number;
  /** from 0, an open hand, to 1, when thumb and index meet and the others are curled */
  pinch?: number;
}

/**
 * Draws a hand held up to a camera: round strokes of skin with a light along them, which is enough for the reader to
 * find it. The reader is tried on it before it is given the learner's own, and the browser tests film it.
 *
 * It uses nothing from outside itself, because the tests send it into a page as text.
 */
export function drawSkin(
  g: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  pose: Pose | null,
) {
  const [skin, light, dark] = ["#c98f6b", "#e3b08c", "#8a5638"];
  const between = (a: number, b: number, part: number) => a + (b - a) * part;
  const closed = pose?.pinch ?? 0;
  const bent = (open: number[][], shut: number[][]) =>
    open.map((point, i) => point.map((value, axis) => between(value, shut[i][axis], closed)));
  const limb = (points: number[][], thick: number, thin: number) => {
    const passes: [string, number, number][] = [
      [dark, 1.8, 0],
      [skin, 0, 0],
      [light, -9, -2.5],
    ];
    for (const [colour, grow, shift] of passes) {
      g.fillStyle = colour;
      for (let i = 0; i < points.length - 1; i++)
        for (let j = 0; j <= 10; j++) {
          const wide = between(thick, thin, (i + j / 10) / (points.length - 1)) + grow;
          if (wide <= 1) continue;
          const x = between(points[i][0], points[i + 1][0], j / 10) + shift;
          g.beginPath();
          g.arc(x, between(points[i][1], points[i + 1][1], j / 10), wide / 2, 0, 7);
          g.fill();
        }
    }
  };
  g.fillStyle = "#6f7f86";
  g.fillRect(0, 0, width, height);
  if (!pose) return;
  g.save();
  g.translate(pose.x * width, pose.y * height);
  g.rotate(pose.tilt ?? 0);
  g.scale(height / 600, height / 600);
  // the arm, the palm, then the fingers from the little one to the thumb
  limb([[0, 150], [0, 60]], 44, 40); // prettier-ignore
  g.fillStyle = dark;
  g.beginPath();
  g.roundRect(-36, -28, 72, 92, 26);
  g.fill();
  const palm = g.createRadialGradient(-8, 8, 8, 0, 14, 62);
  palm.addColorStop(0, light);
  palm.addColorStop(1, skin);
  g.fillStyle = palm;
  g.beginPath();
  g.roundRect(-34.5, -26.5, 69, 89, 25);
  g.fill();
  // Closed, the fingers lie folded over the palm and the thumb is on the tip of the index, as a closed hand shows them
  // to a camera. The reader was tried on other drawings in a few thousand places: fingers drawn short it takes for open
  // ones now and then, and two tips that meet beside the palm it finds too far apart in about one place out of twenty.
  limb(bent([[26, -16], [32, -48], [38, -76]], [[26, -16], [28, -30], [26, -4]]), 15, 12); // prettier-ignore
  limb(bent([[10, -25], [12, -66], [15, -100]], [[10, -25], [11, -40], [9, -8]]), 18, 14); // prettier-ignore
  limb(bent([[-8, -27], [-9, -71], [-10, -108]], [[-8, -27], [-9, -42], [-9, -10]]), 19, 15); // prettier-ignore
  limb(bent([[-26, -20], [-29, -46], [-31, -70], [-34, -92]], [[-26, -20], [-28, -37], [-28, -28], [-28, -12]]), 18, 13); // prettier-ignore
  limb(bent([[-22, 36], [-44, 16], [-62, -8], [-78, -34]], [[-22, 36], [-40, 22], [-43, 5], [-34, -12]]), 25, 16); // prettier-ignore
  // the creases, so that the palm reads as one
  g.strokeStyle = "rgba(110,60,35,.55)";
  g.lineWidth = 1.6;
  for (const [ax, ay, bx, by, cx, cy] of [
    [-28, -4, 0, 6, 26, -8],
    [-26, 4, -2, 22, 14, 50],
    [-18, -8, -12, 26, -20, 52],
  ]) {
    g.beginPath();
    g.moveTo(ax, ay);
    g.quadraticCurveTo(bx, by, cx, cy);
    g.stroke();
  }
  g.restore();
}

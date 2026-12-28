/** A hand cut into tiles, the way a panel is: what the bench draws over the learner's own, and the plates print. */
import { FINGERS, type Hand, type Spot } from "@/lib/hands/hand";

/** `one` and `two` are the two glazes of the craft; the third tile is left the colour of bone. */
export interface HandTile {
  points: Spot[];
  glaze: "one" | "two" | "bone";
}

/** A long tile with a point at both ends, from one joint of a finger to the next. */
function link([ax, ay]: Spot, [bx, by]: Spot, width: number): Spot[] {
  const long = Math.hypot(bx - ax, by - ay) || 1;
  const [ux, uy] = [(bx - ax) / long, (by - ay) / long];
  const [nx, ny] = [(-uy * width) / 2, (ux * width) / 2];
  const cut = Math.min(width / 2, long * 0.38);
  return [
    [ax, ay],
    [ax + ux * cut + nx, ay + uy * cut + ny],
    [bx - ux * cut + nx, by - uy * cut + ny],
    [bx, by],
    [bx - ux * cut - nx, by - uy * cut - ny],
    [ax + ux * cut - nx, ay + uy * cut - ny],
  ];
}

/** Four tiles for the palm, three for each finger. */
export function tilesOf({ spots, palm }: Hand): HandTile[] {
  const [wrist, thumb, joint, , , index, , , , middle, , , , ring, , , , little] = spots;
  return [
    { points: [wrist, thumb, joint, index], glaze: "two" },
    { points: [wrist, index, middle], glaze: "one" },
    { points: [wrist, middle, ring], glaze: "bone" },
    { points: [wrist, ring, little], glaze: "one" },
    ...FINGERS.flatMap((joints, finger) =>
      joints.slice(1).map((to, i): HandTile => {
        const width = palm * (finger === 4 ? 0.2 : 0.24) * (1 - 0.1 * i);
        return {
          points: link(spots[joints[i]], spots[to], width),
          glaze: i % 2 ? "bone" : finger % 2 ? "one" : "two",
        };
      }),
    ),
  ];
}

/** The corners of a star, or of a lozenge when it has two points. */
export const starAt = ([x, y]: Spot, radius: number, points = 8, heart = 0.62): Spot[] =>
  Array.from({ length: points * 2 }, (_, i): Spot => {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const away = i % 2 ? radius * heart : radius;
    return [x + away * Math.cos(angle), y + away * Math.sin(angle)];
  });

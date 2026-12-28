/**
 * What cut wood looks like.
 *
 * A part is a block with its tenons added, and its mortises, grooves and notches taken away, as the engine reads it.
 * From that come its faces and its edges, for the bench in 3D, and a drawing of any number of parts together, for a
 * plate, for a kept piece, and for a screen without 3D.
 */
import { TIMBER } from "@/lib/timber";

/** Along x to the right, along y up from the bench, along z towards the joiner. */
export type Axis = 0 | 1 | 2;
export type Mm3 = [number, number, number];
/** The low corner of a block, then its high corner, in millimetres. */
export type Box = [number, number, number, number, number, number];
export type Tone = "leg" | "rail" | "stretcher" | "seat" | "panel" | "wedge";

/** The axis along which a dovetail gets wider, and towards which side of it. */
type Flare = [axis: Axis, side: number];

/** A part where it stands in the finished piece. The boxes of its joints are measured from its own middle. */
export interface Stock {
  id: string;
  tone: Tone;
  at: Mm3;
  size: Mm3;
  /**
   * `out` is the end of a tenon that comes out on the other side of the part it goes through. A `peg` is a pin of its own,
   * driven into the part: it is not cut from the same wood.
   */
  tenons?: { in: string; box: Box; flare?: Flare; out?: boolean; peg?: boolean }[];
  /** `open` is a notch, a step or a lap: wood taken from the outside. The others are the inside of a joint. */
  cuts?: { for: string; box: Box; flare?: Flare; open?: boolean }[];
}

const AXES = [0, 1, 2] as const;
const EPS = 0.02;

export const boxOf = ({ at, size }: Pick<Stock, "at" | "size">): Box =>
  [...AXES.map((i) => at[i] - size[i] / 2), ...AXES.map((i) => at[i] + size[i] / 2)] as Box;

/** The block that holds all the others. */
export const around = (boxes: readonly Box[]): Box =>
  [
    ...AXES.map((i) => Math.min(...boxes.map((box) => box[i]))),
    ...AXES.map((i) => Math.max(...boxes.map((box) => box[i + 3]))),
  ] as Box;

// ---------------------------------------------------------------------- cells

/** What a face is made of: along the fibres, across them, or the inside of a joint. */
export const SKINS = ["wood", "end", "hollow"] as const;
export type Skin = (typeof SKINS)[number];

const NOTHING = 0;
const BODY = 1;
/** A tenon that disappears in its mortise. It is shown lighter, so that the eye finds it. */
const TONGUE = 2;

/** A part cut along every plane that any of its joints touches. Each cell is wood, or it is not. */
interface Cells {
  lines: number[][];
  size: Mm3;
  what: Uint8Array;
  index: (i: number, j: number, k: number) => number;
  /** What is seen on one side of a cell of wood. Nothing, when there is more wood behind it. */
  skin: (cell: Mm3, axis: Axis, side: 1 | -1) => Skin | null;
  /** Where a point of the block really lies: the cheeks of a dovetail lean. */
  bend: (point: Mm3) => Mm3;
}

function cellsOf(stock: Stock): Cells {
  const half = stock.size.map((length) => length / 2) as Mm3;
  const body = [-half[0], -half[1], -half[2], ...half] as Box;
  const tenons = stock.tenons ?? [];
  const cuts = stock.cuts ?? [];
  const whole = around([body, ...tenons.map((tenon) => tenon.box)]);
  const lines = AXES.map((axis) => {
    const all = [body, ...tenons.map((tenon) => tenon.box), ...cuts.map((cut) => cut.box)]
      .flatMap((box) => [box[axis], box[axis + 3]])
      .filter((v) => v > whole[axis] - EPS && v < whole[axis + 3] + EPS)
      .sort((a, b) => a - b);
    return all.filter((v, i) => i === 0 || v - all[i - 1] > EPS);
  });
  const size = lines.map((line) => line.length - 1) as Mm3;
  const index = (i: number, j: number, k: number) => (i * size[1] + j) * size[2] + k;
  const what = new Uint8Array(size[0] * size[1] * size[2]);
  const joint = new Uint8Array(what.length);
  const middle = (axis: Axis, i: number) => (lines[axis][i] + lines[axis][i + 1]) / 2;
  const holds = (box: Box, [x, y, z]: Mm3) =>
    x > box[0] && x < box[3] && y > box[1] && y < box[4] && z > box[2] && z < box[5];
  for (let i = 0; i < size[0]; i++)
    for (let j = 0; j < size[1]; j++)
      for (let k = 0; k < size[2]; k++) {
        const point: Mm3 = [middle(0, i), middle(1, j), middle(2, k)];
        const at = index(i, j, k);
        const taken = cuts.filter((cut) => holds(cut.box, point));
        if (taken.length) joint[at] = taken.some((cut) => cut.open) ? 0 : 1;
        else if (holds(body, point)) what[at] = BODY;
        else {
          const tenon = tenons.find(({ box }) => holds(box, point));
          if (tenon) what[at] = tenon.out || tenon.flare ? BODY : TONGUE;
        }
      }

  const fibres = grainOf(stock);
  const skin: Cells["skin"] = (cell, axis, side) => {
    const next = [...cell] as Mm3;
    next[axis] += side;
    const inside = next[axis] >= 0 && next[axis] < size[axis];
    const at = inside ? index(...next) : -1;
    if (inside && what[at] !== NOTHING) return null;
    if (inside && joint[at]) return "hollow";
    return what[index(...cell)] === TONGUE || axis === fibres ? "end" : "wood";
  };

  const flares = [...tenons, ...cuts].flatMap(({ box, flare }) => (flare ? [{ box, flare }] : []));
  const bend: Cells["bend"] = (at) => {
    const point = [...at] as Mm3;
    for (const { box, flare } of flares) {
      const [axis, side] = flare;
      const other = (2 - axis) as Axis;
      if (point[other] < box[other] - EPS || point[other] > box[other + 3] + EPS) continue;
      const deep = box[axis + 3] - box[axis];
      const fromEnd = (side > 0 ? box[axis + 3] - point[axis] : point[axis] - box[axis]) / deep;
      if (fromEnd < -EPS || fromEnd > 1 + EPS) continue;
      // as wide as its block at its end, and narrow at its root
      const lean = Math.min(5, deep * 0.24) * fromEnd;
      if (Math.abs(point[1] - box[1]) < EPS) point[1] += lean;
      else if (Math.abs(point[1] - box[4]) < EPS) point[1] -= lean;
    }
    return point;
  };
  return { lines, size, what, index, skin, bend };
}

/** Where a corner of the grid lies, before any bend. */
const corner = ({ lines }: Cells, at: Mm3): Mm3 => [lines[0][at[0]], lines[1][at[1]], lines[2][at[2]]];

/** The axis the fibres run along: a board is always cut the long way of the tree. */
export const grainOf = ({ size }: Pick<Stock, "size">): Axis => size.indexOf(Math.max(...size)) as Axis;

/** The four corners of one side of a block of cells, in the order they are met going round it from outside. */
function sideOf(low: Mm3, high: Mm3, axis: Axis, side: 1 | -1): Mm3[] {
  const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
  const ring = [
    [low[u], low[v]],
    [high[u], low[v]],
    [high[u], high[v]],
    [low[u], high[v]],
  ];
  if (side < 0) ring.reverse();
  return ring.map(([a, b]) => {
    const point = [0, 0, 0] as Mm3;
    point[axis] = side > 0 ? high[axis] : low[axis];
    point[u] = a;
    point[v] = b;
    return point;
  });
}

/** Every face of the wood, a cell at a time. */
function* faces(cells: Cells): Generator<{ cell: Mm3; axis: Axis; side: 1 | -1; skin: Skin }> {
  const [a, b, c] = cells.size;
  for (let i = 0; i < a; i++)
    for (let j = 0; j < b; j++)
      for (let k = 0; k < c; k++) {
        if (cells.what[cells.index(i, j, k)] === NOTHING) continue;
        for (const axis of AXES)
          for (const side of [1, -1] as const) {
            const skin = cells.skin([i, j, k], axis, side);
            if (skin) yield { cell: [i, j, k], axis, side, skin };
          }
      }
}

interface Edge<Owner> {
  from: Mm3;
  axis: Axis;
  /** What was noted of the faces that meet there. */
  owners: Owner[];
}

/** The lines where the wood turns. A face cut in several cells is still one face: no line is drawn across it. */
function edges<Owner>(
  cells: Cells,
  note: (face: { cell: Mm3; axis: Axis; side: 1 | -1 }) => Owner | undefined,
): Edge<Owner>[] {
  const seen = new Map<string, Edge<Owner> & { turns: Set<number> }>();
  for (const face of faces(cells)) {
    const high = face.cell.map((n) => n + 1) as Mm3;
    const ring = sideOf(face.cell, high, face.axis, face.side);
    const owner = note(face);
    ring.forEach((a, n) => {
      const b = ring[(n + 1) % 4];
      const axis = AXES.find((i) => a[i] !== b[i])!;
      const from = a[axis] < b[axis] ? a : b;
      const key = `${axis} ${from.join(" ")}`;
      const edge = seen.get(key) ?? { from, axis, owners: [], turns: new Set<number>() };
      edge.turns.add(face.axis * 2 + (face.side > 0 ? 1 : 0));
      if (owner !== undefined) edge.owners.push(owner);
      seen.set(key, edge);
    });
  }
  return [...seen.values()].filter((edge) => edge.turns.size > 1);
}

// ------------------------------------------------------------------ the scene

/** A part as a graphics card takes it: triangles sorted by skin, and the ends of its edges, two by two. */
export interface Solid {
  position: Float32Array;
  normal: Float32Array;
  uv: Float32Array;
  /** For each of `SKINS`: the first corner of its triangles, and how many there are. */
  groups: { start: number; count: number }[];
  lines: Float32Array;
}

/** How much wood one picture of the grain covers, along the fibres and across them. */
const GRAIN = [320, 130] as const;

export function solid(stock: Stock): Solid {
  const cells = cellsOf(stock);
  const along = grainOf(stock);
  const [position, normal, uv]: number[][] = [[], [], []];
  const all = [...faces(cells)];
  // two boards are never cut from the same place of the tree
  const shift = [...stock.id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) * 0.37;
  const groups = SKINS.map((skin) => {
    const start = position.length / 3;
    for (const face of all) {
      if (face.skin !== skin) continue;
      const high = face.cell.map((n) => n + 1) as Mm3;
      const ring = sideOf(face.cell, high, face.axis, face.side).map((point) => cells.bend(corner(cells, point)));
      const across = AXES.find((i) => i !== face.axis && i !== along)!;
      const n = steep(ring);
      for (const i of [0, 1, 2, 0, 2, 3]) {
        position.push(...ring[i]);
        normal.push(...n);
        uv.push(ring[i][along] / GRAIN[0] + shift, ring[i][across] / GRAIN[1] + shift);
      }
    }
    return { start, count: position.length / 3 - start };
  });
  const lines = edges(cells, () => undefined).flatMap(({ from, axis }) => {
    const to = [...from] as Mm3;
    to[axis] += 1;
    return [from, to].flatMap((point) => cells.bend(corner(cells, point)));
  });
  return {
    position: new Float32Array(position),
    normal: new Float32Array(normal),
    uv: new Float32Array(uv),
    groups,
    lines: new Float32Array(lines),
  };
}

/** The direction a flat face looks in. */
function steep([a, b, c]: Mm3[]): Mm3 {
  const [p, q] = [b.map((v, i) => v - a[i]), c.map((v, i) => v - a[i])];
  const n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const length = Math.hypot(...n) || 1;
  return n.map((v) => v / length) as Mm3;
}

// ---------------------------------------------------------------- the drawing

type Point = readonly [number, number];
/** Where one millimetre along each axis goes on the paper. The eye is always above, in front and to the right. */
export type View = readonly [x: Point, y: Point, z: Point];

/** What an eye sees of the three axes when it turns to the right, and rises above the bench, by so many degrees. */
function from(turned: number, raised: number): View {
  const [t, r] = [turned, raised].map((degrees) => (degrees * Math.PI) / 180);
  return [
    [Math.cos(t), Math.sin(t) * Math.sin(r)],
    [0, -Math.cos(r)],
    [-Math.sin(t), Math.cos(t) * Math.sin(r)],
  ];
}
/** A piece that stands, as somebody in front of it sees it. */
export const STANDING = from(33, 24);
/** A piece that is put together lying on the bench. */
export const LYING = from(20, 56);

export const seen = (view: View, [x, y, z]: Mm3): Point => [
  x * view[0][0] + y * view[1][0] + z * view[2][0],
  x * view[0][1] + y * view[1][1] + z * view[2][1],
];

/** What a block hides behind it: its three far corners are never seen, and the six others go round it. */
export function silhouette(view: View, [x0, y0, z0, x1, y1, z1]: Box): Point[] {
  const ring: Mm3[] = [
    [x0, y0, z1],
    [x1, y0, z1],
    [x1, y0, z0],
    [x1, y1, z0],
    [x0, y1, z0],
    [x0, y1, z1],
  ];
  return ring.map((point) => seen(view, point));
}

export interface Drawing {
  /** x, y, width and height of what is drawn. */
  box: [number, number, number, number];
  /** From the back to the front. What has no fill is a line. `part` counts the parts in the order they were given. */
  strokes: { part: number; d: string; fill?: string }[];
}

/** A block of one part with what can be seen of it: its sides, each a flat box, and its edges, each a box as thin as a line. */
interface Block {
  part: number;
  box: Box;
  sides: { box: Box; axis: Axis; skin: Skin }[];
  lines: Box[];
}

/** A drawing of the parts that are there, each cut as it is. */
export function drawing(parts: readonly Stock[], view: View): Drawing {
  const wood = parts.map(cellsOf);
  const strokes: Drawing["strokes"] = [];
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  const path = (part: number, points: Mm3[]) =>
    points
      .map((point, i) => {
        const { at } = parts[part];
        const local = wood[part].bend(point.map((v, axis) => v - at[axis]) as Mm3);
        const [x, y] = seen(view, local.map((v, axis) => v + at[axis]) as Mm3).map(Math.round);
        [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
        return `${i ? "L" : "M"}${x} ${y}`;
      })
      .join("");
  const add = (part: number, d: string, fill?: string) => {
    const last = strokes.at(-1);
    if (last && last.part === part && last.fill === fill) last.d += d;
    else strokes.push({ part, d, ...(fill && { fill }) });
  };
  for (const { part, sides, lines } of paint(parts.flatMap((stock, part) => blocksOf(stock, part, wood[part])))) {
    for (const { box, axis, skin } of sides) {
      const ring = sideOf([box[0], box[1], box[2]], [box[3], box[4], box[5]], axis, 1);
      add(part, `${path(part, ring)}z`, shade(parts[part].tone, skin, axis));
    }
    const edges = lines.map(([x0, y0, z0, x1, y1, z1]) =>
      path(part, [
        [x0, y0, z0],
        [x1, y1, z1],
      ]),
    );
    if (edges.length) add(part, edges.join(""));
  }
  return { box: strokes.length ? [left, top, right - left, bottom - top] : [0, 0, 0, 0], strokes };
}

/** Cells put back together into blocks, so that a part is painted in a few strokes. */
function blocksOf(stock: Stock, part: number, cells: Cells): Block[] {
  const left = new Set<number>();
  cells.what.forEach((what, i) => what !== NOTHING && left.add(i));
  const blocks: (Block & { low: Mm3; high: Mm3 })[] = [];
  const mine = new Int16Array(cells.what.length).fill(-1);
  const place = (low: Mm3, high: Mm3) =>
    [low, high].flatMap((at) => corner(cells, at).map((v, axis) => v + stock.at[axis])) as Box;
  for (const start of left) {
    const low = unpack(start, cells.size);
    const high = low.map((n) => n + 1) as Mm3;
    for (const axis of [2, 1, 0] as const) {
      // as long as the whole next layer is wood, the block grows by it
      while (high[axis] < cells.size[axis]) {
        const layer: number[] = [];
        const [from, to] = [[...low] as Mm3, [...high] as Mm3];
        from[axis] = high[axis];
        to[axis] = high[axis] + 1;
        each(from, to, (i, j, k) => layer.push(cells.index(i, j, k)));
        if (!layer.every((i) => left.has(i))) break;
        high[axis] += 1;
      }
    }
    each(low, high, (i, j, k) => {
      left.delete(cells.index(i, j, k));
      mine[cells.index(i, j, k)] = blocks.length;
    });
    blocks.push({ part, box: place(low, high), low, high, sides: [], lines: [] });
  }
  for (const block of blocks) {
    for (const axis of AXES) {
      for (const { from, to, skin } of plain(cells, block, axis)) {
        const box = place(from, to);
        // the side of a block that looks at the eye is the far one of its own axis
        box[axis] = box[axis + 3];
        block.sides.push({ box, axis, skin });
      }
    }
  }
  const visible = edges(cells, ({ cell, side }) => (side > 0 ? mine[cells.index(...cell)] : undefined));
  for (const { from, to, owners } of joined(visible)) {
    if (!owners.length) continue;
    // where two blocks meet, the one in front draws the line: it is painted last
    const front = owners.reduce((a, b) => (under(blocks[a].box, blocks[b].box) ? b : a));
    blocks[front].lines.push(place(from, to));
  }
  return blocks;
}

/** Whether one block lies behind another: a plane between them has the first on its far side. */
const under = (a: Box, b: Box) => AXES.some((i) => a[i + 3] <= b[i] + EPS);

const unpack = (at: number, size: Mm3): Mm3 => [
  Math.floor(at / (size[1] * size[2])),
  Math.floor(at / size[2]) % size[1],
  at % size[2],
];

function each(low: Mm3, high: Mm3, visit: (i: number, j: number, k: number) => void) {
  for (let i = low[0]; i < high[0]; i++)
    for (let j = low[1]; j < high[1]; j++) for (let k = low[2]; k < high[2]; k++) visit(i, j, k);
}

/** What can be seen of one side of a block, in as few rectangles as a simple rule finds. */
function plain(cells: Cells, { low, high }: { low: Mm3; high: Mm3 }, axis: Axis): { from: Mm3; to: Mm3; skin: Skin }[] {
  const [u, v] = [(axis + 1) % 3, (axis + 2) % 3] as [Axis, Axis];
  const layer = high[axis] - 1;
  const at = (n: number, a: number, b: number): Mm3 => {
    const point = [0, 0, 0] as Mm3;
    [point[axis], point[u], point[v]] = [n, a, b];
    return point;
  };
  const skins = new Map<string, Skin>();
  for (let a = low[u]; a < high[u]; a++)
    for (let b = low[v]; b < high[v]; b++) {
      const skin = cells.skin(at(layer, a, b), axis, 1);
      if (skin) skins.set(`${a} ${b}`, skin);
    }
  const out: { from: Mm3; to: Mm3; skin: Skin }[] = [];
  for (const [key, skin] of skins) {
    const [a, b] = key.split(" ").map(Number);
    const same = (i: number, j: number) => skins.get(`${i} ${j}`) === skin;
    let [toA, toB] = [a + 1, b + 1];
    while (same(a, toB)) toB += 1;
    while (Array.from({ length: toB - b }, (_, n) => same(toA, b + n)).every(Boolean)) toA += 1;
    for (let i = a; i < toA; i++) for (let j = b; j < toB; j++) skins.delete(`${i} ${j}`);
    out.push({ from: at(layer, a, b), to: at(layer + 1, toA, toB), skin });
  }
  return out;
}

/** Edges that follow each other on one line and belong to the same blocks, as one. */
function joined(all: Edge<number>[]): { from: Mm3; to: Mm3; owners: number[] }[] {
  const lines = new Map<string, Edge<number>[]>();
  for (const edge of all) {
    const owners = [...new Set(edge.owners)].sort((a, b) => a - b);
    const across = edge.from.map((n, i) => (i === edge.axis ? "" : n)).join(" ");
    const key = `${edge.axis} ${across} ${owners.join(" ")}`;
    lines.set(key, [...(lines.get(key) ?? []), { ...edge, owners }]);
  }
  return [...lines.values()].flatMap((line) => {
    const axis = line[0].axis;
    const out: { from: Mm3; to: Mm3; owners: number[] }[] = [];
    for (const { from, owners } of line.sort((a, b) => a.from[axis] - b.from[axis])) {
      const last = out.at(-1);
      if (last?.to[axis] === from[axis]) last.to[axis] += 1;
      else out.push({ from, to: from.map((n, i) => (i === axis ? n + 1 : n)) as Mm3, owners });
    }
    return out;
  });
}

/** On which side of a plane a box lies: behind it, in front of it, or on both sides. */
const sideOfPlane = (box: Box, axis: Axis, at: number): -1 | 0 | 1 =>
  box[axis] >= at - EPS ? 1 : box[axis + 3] <= at + EPS ? -1 : 0;

/** A block cut in two by a plane that goes through it, with its sides and its lines. */
function parted(block: Block, axis: Axis, at: number): [behind: Block, front: Block] {
  const half = (front: boolean): Block => {
    const own = (box: Box): Box[] => {
      const side = sideOfPlane(box, axis, at);
      if (side) return side > 0 === front ? [box] : [];
      const kept = [...box] as Box;
      kept[front ? axis : axis + 3] = at;
      return [kept];
    };
    return {
      part: block.part,
      box: own(block.box)[0],
      sides: block.sides.flatMap((side) => own(side.box).map((box) => ({ ...side, box }))),
      lines: block.lines.flatMap(own),
    };
  };
  return [half(false), half(true)];
}

/**
 * The blocks from the farthest to the nearest. A plane has everything behind it on one side and everything in front of
 * it on the other, so the wood is parted again and again until every block is alone. Rails, tenons and wedges can hide
 * each other in a ring: then no plane leaves them all whole, and the one that cuts the fewest is taken.
 */
function paint(blocks: Block[]): Block[] {
  let best: { axis: Axis; at: number; cost: number } | undefined;
  for (const axis of AXES) {
    for (const at of new Set(blocks.flatMap(({ box }) => [box[axis], box[axis + 3]]))) {
      const sides = blocks.map(({ box }) => sideOfPlane(box, axis, at));
      if (sides.every((side) => side > 0) || sides.every((side) => side < 0)) continue;
      const cut = sides.filter((side) => side === 0).length;
      const cost = cut * blocks.length + Math.abs(sides.reduce<number>((sum, side) => sum + side, 0));
      if (!best || cost < best.cost) best = { axis, at, cost };
    }
  }
  if (!best || blocks.length < 2) return blocks;
  const { axis, at } = best;
  const [behind, front]: [Block[], Block[]] = [[], []];
  for (const block of blocks) {
    const side = sideOfPlane(block.box, axis, at);
    const [far, near] = side ? [block, block] : parted(block, axis, at);
    if (side <= 0) behind.push(far);
    if (side >= 0) front.push(near);
  }
  return [...paint(behind), ...paint(front)];
}

// --------------------------------------------------------------------- colours

const mixed = (hex: string, towards: number, share: number) =>
  "#" +
  [1, 3, 5]
    .map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - share) + towards * share))
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("");

const shades = new Map<string, string>();

/** Light falls from above and from the left: the right side of a part is the dark one. */
export function shade(tone: Tone, skin: Skin, axis: Axis): string {
  const key = `${skin === "wood" ? tone : skin} ${axis}`;
  let colour = shades.get(key);
  if (!colour) {
    const plain = skin === "wood" ? TIMBER[tone] : TIMBER[skin];
    colour =
      skin === "hollow" ? plain : axis === 1 ? mixed(plain, 255, 0.2) : axis === 0 ? mixed(plain, 0, 0.24) : plain;
    shades.set(key, colour);
  }
  return colour;
}

// ------------------------------------------------------------ the finished piece

/** Whether a piece is put together lying on the bench, like a door. */
export function isFlat(parts: readonly Pick<Stock, "at" | "size">[]): boolean {
  if (!parts.length) return false;
  const box = around(parts.map(boxOf));
  return box[4] - box[1] < 0.25 * Math.min(box[3] - box[0], box[5] - box[2]);
}

/** A part after so many quarter turns about the upright: each one sends what looked to the right to the back. */
export function turned(stock: Stock, quarters: number): Stock {
  let part = stock;
  for (let n = ((quarters % 4) + 4) % 4; n > 0; n--) {
    const box = ([x0, y0, z0, x1, y1, z1]: Box): Box => [z0, y0, -x1, z1, y1, -x0];
    const flare = ([axis, side]: Flare): Flare => (axis === 0 ? [2, -side] : [0, side]);
    const joint = <J extends { box: Box; flare?: Flare }>(one: J): J => ({
      ...one,
      box: box(one.box),
      ...(one.flare && { flare: flare(one.flare) }),
    });
    part = {
      ...part,
      size: [part.size[2], part.size[1], part.size[0]],
      tenons: part.tenons?.map(joint),
      cuts: part.cuts?.map(joint),
    };
  }
  return part;
}

/** The sides of a part on which a joint opens, seen from above: x to the right, z towards the joiner. */
export function mouths({ size, cuts = [] }: Stock): [x: number, z: number][] {
  const sides = ([axis, side]: readonly [Axis, 1 | -1]) =>
    cuts.some(
      ({ box, open }) => !open && (side > 0 ? box[axis + 3] > size[axis] / 2 - EPS : box[axis] < EPS - size[axis] / 2),
    );
  const all = ([0, 2] as const).flatMap((axis) => ([1, -1] as const).map((side) => [axis, side] as const));
  return all.filter(sides).map(([axis, side]) => (axis === 0 ? [side, 0] : [0, side]));
}

/** A piece that lies on the bench, stood on its end: what was far from the joiner is up. It has no dovetails. */
export function stood(parts: readonly Stock[]): Stock[] {
  const box = ([x0, y0, z0, x1, y1, z1]: Box): Box => [x0, -z1, y0, x1, -z0, y1];
  return parts.map((part) => ({
    ...part,
    at: [part.at[0], -part.at[2], part.at[1]],
    size: [part.size[0], part.size[2], part.size[1]],
    tenons: part.tenons?.map((tenon) => ({ ...tenon, box: box(tenon.box) })),
    cuts: part.cuts?.map((cut) => ({ ...cut, box: box(cut.box) })),
  }));
}

/** Parts that are home, without what nobody can see any more: blind tenons, and the mortises they fill. */
export function closed(parts: readonly Stock[]): Stock[] {
  const here = new Map(parts.map((part) => [part.id, part]));
  /** A joint that comes out of the wood somewhere else than where it goes in. */
  const shows = (box: Box, at: Mm3, taker: Stock) => {
    const body = boxOf(taker);
    const ends = AXES.flatMap((i) => [box[i] + at[i] < body[i] + EPS, box[i + 3] + at[i] > body[i + 3] - EPS]);
    return ends.filter(Boolean).length > 1;
  };
  return parts.map((part) => ({
    ...part,
    tenons: part.tenons?.filter(({ box, out, in: into }) => {
      const taker = here.get(into);
      return out || !taker || shows(box, part.at, taker);
    }),
    cuts: part.cuts?.filter((cut) => cut.open || !here.has(cut.for) || shows(cut.box, part.at, part)),
  }));
}

/** A piece as its maker would show it: standing, and seen from a little above. */
export const portrait = (parts: readonly Stock[]): Drawing =>
  drawing(closed(isFlat(parts) ? stood(parts) : parts), STANDING);

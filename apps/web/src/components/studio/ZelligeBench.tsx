"use client";

import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { flushSync } from "react-dom";
import {
  Copy,
  Download,
  FlipVertical2,
  Hand as HandIcon,
  ListChecks,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Scan,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/Button";
import { Plate } from "@/components/Plate";
import { useToast } from "@/components/Providers";
import { BenchHand, type Handled } from "@/components/studio/BenchHand";
import { BenchKeys } from "@/components/studio/BenchKeys";
import { ModelPlate } from "@/components/studio/ModelPlate";
import { Sheet } from "@/components/studio/Sheet";
import { Swatches } from "@/components/studio/Swatches";
import { useT } from "@/i18n/client";
import { number } from "@/lib/format";
import { keyOf, KEYS } from "@/lib/keys";
import { PAINT } from "@/lib/paint";
import type { BenchProps, Model } from "@/lib/studio";
import {
  analyse,
  area,
  centroid,
  GLAZES,
  SHAPES,
  snap,
  tilePolygon,
  TOL,
  type GlazeId,
  type ShapeId,
  type Snap,
  type Tile,
  type Vec,
} from "@/lib/zellige/engine";
import {
  cuttingList,
  drawPanel,
  freeName,
  freeSpot,
  GLAZE_ORDER,
  panelBox,
  panelSize,
  panelSvg,
  repeatAround,
  SHAPE_ORDER,
  trayLeft,
  waitingSpot,
} from "@/lib/zellige/panel";

/** To one decimal, as a place on the bench is said aloud; never "-0". */
const tenth = (value: number) => Math.round(value * 10) / 10 || 0;

const GlazedView = dynamic(() => import("./GlazedView").then((m) => m.GlazedView), { ssr: false });

interface ZState {
  tiles: Tile[];
}
interface Words {
  shapes: Record<ShapeId, { names: string; note?: string }>;
  glazes: Record<GlazeId, { names: string; hex: string }>;
}
interface View {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Drag {
  tile: Tile;
  dx: number;
  dy: number;
  fresh: boolean;
  moved: boolean;
  from: Vec;
}
interface Ghost {
  tile: Tile;
  snap: Snap | null;
  /** over the bench, where letting go lays it */
  over: boolean;
  /** still coming from the tray */
  fresh: boolean;
  /** how far a hand has turned it, in eighths */
  turned: number;
}

const JOINT = "var(--color-joint)";
/** Eight pieces around a point. */
const AroundSign = () => (
  <svg width={17} height={17} viewBox="-8 -8 16 16" fill="currentColor" aria-hidden="true">
    {Array.from({ length: 8 }, (_, k) => (
      <path key={k} d="M0-7.6L1.7-5.2 0-2.8-1.7-5.2z" transform={`rotate(${k * 45})`} />
    ))}
  </svg>
);
const points = (poly: readonly Vec[]) => poly.map(([x, y]) => `${x},${-y}`).join(" ");
const save = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export function ZelligeBench({ shop, challenge, state, set }: BenchProps<ZState>) {
  const { t, locale } = useT();
  const toast = useToast();
  const frame = (challenge.frame ?? null) as Vec[] | null;
  const model = "picture" in challenge ? (challenge as Model) : null;
  const assist = Boolean(challenge.assist);
  const fixedTiles = useMemo(
    () => ((challenge.fixed ?? []) as Tile[]).map((tile) => ({ ...tile, fixed: true })),
    [challenge],
  );
  const placed = useMemo(() => (Array.isArray(state.tiles) ? state.tiles : []), [state.tiles]);
  const all = useMemo(() => [...fixedTiles, ...placed], [fixedTiles, placed]);
  const names = shop.definition as unknown as Words;
  const shapeName = (id: ShapeId) => names.shapes[id]?.names ?? id;
  const glazeName = (id: GlazeId) => names.glazes[id]?.names ?? id;

  const [selected, setSelected] = useState<string | null>(null);
  const [glaze, setGlaze] = useState<GlazeId>("cobalt");
  const [said, setSaid] = useState("");
  const tray = useRef<HTMLUListElement>(null);
  const [ghost, showGhost] = useState<Ghost | null>(null);
  const held = useRef<Ghost | null>(null);
  const setGhost = (next: Ghost | null) => {
    held.current = next;
    showGhost(next);
  };
  const carried = useRef(false);
  const [panel, setPanel] = useState<"list" | "reveal" | "model" | null>(null);
  const [byHand, setByHand] = useState(false);
  const [edge, setEdge] = useState(3);
  const around = useCallback(
    (tiles: readonly Tile[]): View => {
      const [a, b, c, d] = panelBox(tiles, frame, frame ? 1.3 : 1.2, 5.5);
      // under a frame there is a strip where new pieces wait
      const under = frame ? Math.max(0, panelBox([], frame)[1] - 2.6 - b) + 0.4 : 0;
      return { x: a, y: b - under, w: c - a, h: d - b + under };
    },
    [frame],
  );
  const home = useMemo(() => around(fixedTiles), [around, fixedTiles]);
  const [view, setView] = useState<View>(home);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const pan = useRef<{ view: View; from: [number, number]; scale: number } | null>(null);
  const pinch = useRef<{ view: View; gap: number } | null>(null);
  const touches = useRef(new Map<number, [number, number]>());

  const left = useMemo(
    () =>
      trayLeft((challenge.tray ?? {}) as Partial<Record<ShapeId, number>>, (challenge.start ?? []) as Tile[], placed),
    [challenge, placed],
  );
  const trayShapes = left ? SHAPE_ORDER.filter((s) => s in left) : SHAPE_ORDER;
  const report = useMemo(() => analyse(all, frame), [all, frame]);
  const clashing = useMemo(() => new Set(report.overlaps.flatMap((o) => [o.a, o.b])), [report]);
  // a piece wholly outside the frame is only waiting; one that straddles its edge is a fault to show
  const [spilling, waiting] = useMemo(() => {
    const whole = new Map(all.map((tile) => [tile.id, area(tilePolygon(tile))]));
    const out = report.outside ?? [];
    const idle = new Set(out.filter((o) => o.area >= (whole.get(o.id) ?? 0) - 0.02).map((o) => o.id));
    return [new Set(out.filter((o) => !idle.has(o.id)).map((o) => o.id)), idle];
  }, [report, all]);
  const current = placed.find((tile) => tile.id === selected) ?? null;
  /**
   * What a piece can be repeated around: the centre of a model, or the first piece laid on the open bench. An exercise
   * has none: finding where each piece goes is what it asks for.
   */
  const centre = useMemo<Vec | null>(() => {
    if (model && frame) return centroid(frame);
    return challenge.level === "creative" && placed.length > 0 ? [placed[0].x, placed[0].y] : null;
  }, [model, frame, challenge.level, placed]);
  const canRepeat =
    current && centre && !waiting.has(current.id) && Math.hypot(current.x - centre[0], current.y - centre[1]) > 0.05;

  /* ------------------------------------------------------------- geometry */
  const world = useCallback((clientX: number, clientY: number): Vec => {
    const el = svg.current;
    const ctm = el?.getScreenCTM();
    if (!el || !ctm) return [0, 0];
    const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    return [p.x, -p.y];
  }, []);
  const inside = (clientX: number, clientY: number) => {
    const box = svg.current?.getBoundingClientRect();
    return Boolean(box && clientX >= box.left && clientX <= box.right && clientY >= box.top && clientY <= box.bottom);
  };
  const settle = useCallback(
    (tile: Tile, others: readonly Tile[], rotate: boolean) => {
      const hit = snap(tile, others, frame, { rotate });
      return { tile: hit ? { ...tile, x: hit.x, y: hit.y, r: hit.r } : tile, snap: hit };
    },
    [frame],
  );
  const zoom = useCallback((factor: number, about?: Vec) => {
    setView((v) => {
      const w = Math.min(70, Math.max(3.5, v.w / factor));
      const k = w / v.w;
      const [ax, ay] = about ?? [v.x + v.w / 2, v.y + v.h / 2];
      return { x: ax - (ax - v.x) * k, y: ay - (ay - v.y) * k, w, h: v.h * k };
    });
  }, []);
  const fit = useCallback(() => setView(around(all)), [around, all]);

  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    // a wheel zooms only where the studio fills the screen, so the page can still be scrolled elsewhere
    const wide = window.matchMedia("(min-width: 64rem)");
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !wide.matches) return;
      e.preventDefault();
      zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, world(e.clientX, e.clientY));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoom, world]);

  /* ---------------------------------------------------------------- edits */
  const commit = (tiles: Tile[], group?: string) => set({ ...state, tiles }, group ? { group } : undefined);
  const fresh = (shape: ShapeId, at: Vec): Tile => ({
    id: freeName(all),
    shape,
    x: at[0],
    y: at[1],
    r: 0,
    glaze,
  });
  const canAdd = (shape: ShapeId) => !left || (left[shape] ?? 0) > 0;
  /** Says where a piece lies, for whoever moves it by ear. */
  const tell = (tile: Tile) =>
    setSaid(
      t("studio.zellige.where", {
        shape: shapeName(tile.shape),
        x: number(tenth(tile.x), locale, 1),
        y: number(tenth(tile.y), locale, 1),
        r: tile.r * 45,
      }),
    );

  /** A new piece on the bench has the keyboard: R turns it, the arrows move it, Escape comes back to the tray. */
  const take = (tile: Tile) => {
    flushSync(() => {
      commit([...placed, tile]);
      setSelected(tile.id);
    });
    svg.current?.querySelector<SVGElement>(`[data-tile="${tile.id}"]`)?.focus({ preventScroll: true });
  };
  const add = (shape: ShapeId) => {
    if (!canAdd(shape)) return;
    const centre: Vec = [view.x + view.w / 2, view.y + view.h / 2];
    const tile = fresh(shape, centre);
    // with a frame the piece waits beside it; on an open bench it joins the work in progress
    const [x, y] = frame ? waitingSpot(tile, all, frame) : freeSpot(tile, all, centre);
    const next = frame ? { ...tile, x, y } : settle({ ...tile, x, y }, all, assist).tile;
    take(next);
    tell(next);
  };
  const change = (id: string, patch: Partial<Tile>, group?: string) =>
    commit(
      placed.map((tile) => (tile.id === id ? { ...tile, ...patch } : tile)),
      group,
    );
  const turn = (step: number) => {
    if (!current) return;
    const others = all.filter((o) => o.id !== current.id);
    const turned = settle({ ...current, r: (((current.r + step) % 8) + 8) % 8 }, others, false).tile;
    change(current.id, turned, `turn:${current.id}`);
    tell(turned);
  };
  /** What letting go of a piece does for the pointer: near a neighbour, it falls into place. */
  const lay = () => {
    if (!current) return;
    const others = all.filter((o) => o.id !== current.id);
    const laid = settle(current, others, assist).tile;
    change(current.id, laid);
    tell(laid);
  };
  const remove = () => {
    if (!current) return;
    commit(placed.filter((tile) => tile.id !== current.id));
    setSelected(null);
    svg.current?.focus();
  };
  const copy = () => {
    if (!current || !canAdd(current.shape)) return;
    const tile = { ...fresh(current.shape, [current.x, current.y]), r: current.r, glaze: current.glaze };
    const [x, y] = freeSpot(tile, all, [current.x + 1.2, current.y]);
    take({ ...tile, x, y });
  };
  /** Lays the copies of the piece in hand all around the centre, and gives its glaze to those already there. */
  const repeat = () => {
    if (!current || !centre || !canRepeat) return;
    const turns = typeof challenge.turns === "number" ? [challenge.turns] : [8, 4];
    const found = repeatAround(current, all, centre, turns, frame, left ? (left[current.shape] ?? 0) : undefined);
    if (!found) return toast(t("studio.zellige.aroundNo"), "warn");
    const glazed = new Map(found.repainted.map((tile) => [tile.id, tile]));
    commit([...placed.map((tile) => glazed.get(tile.id) ?? tile), ...found.added]);
    setSaid(
      found.added.length ? t("studio.zellige.aroundLaid", { n: found.added.length }) : t("studio.zellige.aroundSame"),
    );
  };
  const paint = (id: GlazeId) => {
    setGlaze(id);
    if (current && current.glaze !== id) change(current.id, { glaze: id }, `paint:${current.id}`);
  };
  const nudge = (dx: number, dy: number, fine: boolean) => {
    if (!current) return;
    const moved = { ...current, x: current.x + dx, y: current.y + dy };
    const others = all.filter((o) => o.id !== current.id);
    const next = fine ? moved : settle(moved, others, false).tile;
    change(current.id, next, `nudge:${current.id}`);
    tell(next);
  };

  const onKey = (e: ReactKeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = keyOf(e);
    const step = e.shiftKey ? 0.1 : 0.5;
    if (key === "Escape") {
      if (panel) return setPanel(null);
      setSelected(null);
      const from = tray.current?.querySelector<HTMLElement>(`[data-shape="${current?.shape}"]`);
      return (from ?? tray.current?.querySelector("button"))?.focus({ preventScroll: true });
    }
    if (!current) return;
    if (key === "ArrowLeft") nudge(-step, 0, e.shiftKey);
    else if (key === "ArrowRight") nudge(step, 0, e.shiftKey);
    else if (key === "ArrowUp") nudge(0, step, e.shiftKey);
    else if (key === "ArrowDown") nudge(0, -step, e.shiftKey);
    else if (key === "r") turn(e.shiftKey ? 1 : -1);
    else if (key === "a") repeat();
    else if (key === "Enter" || key === " ") lay();
    else if (key === "Delete" || key === "Backspace") remove();
    else if (/^[1-7]$/.test(key)) paint(GLAZE_ORDER[Number(key) - 1]);
    else return;
    e.preventDefault();
  };

  /* -------------------------------------------------------------- pointer */
  /**
   * `turned` is for a hand, which turns a piece while it carries it: in eighths, clockwise. A hand trembles as well:
   * a piece that has found its place under one stays in it until the hand has clearly left.
   */
  const follow = (clientX: number, clientY: number, turned = 0, byHand = false) => {
    const d = drag.current;
    if (!d) return;
    const [wx, wy] = world(clientX, clientY);
    if (!d.moved && !turned && Math.hypot(wx - d.from[0], wy - d.from[1]) < view.w / 160) return;
    d.moved = true;
    const others = all.filter((o) => o.id !== d.tile.id);
    const free = { ...d.tile, x: wx + d.dx, y: wy + d.dy, r: (((d.tile.r - turned) % 8) + 8) % 8 };
    const found = settle(free, others, assist);
    const was = held.current;
    const stays =
      byHand &&
      !found.snap &&
      was?.snap &&
      was.turned === turned &&
      Math.hypot(free.x - was.tile.x, free.y - was.tile.y) < TOL.snap + view.w / 40;
    setGhost({
      ...(stays ? { tile: was.tile, snap: was.snap } : found),
      over: inside(clientX, clientY),
      fresh: d.fresh,
      turned,
    });
  };
  const drop = (clientX: number, clientY: number) => {
    const d = drag.current;
    const g = held.current;
    drag.current = null;
    setGhost(null);
    if (!d || !d.moved || !g) return;
    if (d.fresh) {
      if (inside(clientX, clientY)) take(g.tile);
    } else if (document.elementFromPoint(clientX, clientY)?.closest("[data-tray]")) {
      // carried back to where it came from
      commit(placed.filter((tile) => tile.id !== g.tile.id));
      setSelected(null);
    } else if (g.tile.x !== d.tile.x || g.tile.y !== d.tile.y || g.tile.r !== d.tile.r) {
      commit(placed.map((tile) => (tile.id === g.tile.id ? g.tile : tile)));
    }
  };

  const downOnTile = (e: ReactPointerEvent, tile: Tile) => {
    if (tile.fixed || e.button > 0 || touches.current.size > 0) return;
    e.stopPropagation();
    svg.current?.setPointerCapture(e.pointerId);
    touches.current.set(e.pointerId, [e.clientX, e.clientY]);
    const [wx, wy] = world(e.clientX, e.clientY);
    drag.current = { tile, dx: tile.x - wx, dy: tile.y - wy, fresh: false, moved: false, from: [wx, wy] };
    setSelected(tile.id);
  };
  const downOnBoard = (e: ReactPointerEvent) => {
    if (e.button > 0) return;
    svg.current?.setPointerCapture(e.pointerId);
    touches.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.current.size === 2) {
      const [a, b] = [...touches.current.values()];
      drag.current = null;
      pan.current = null;
      setGhost(null);
      pinch.current = { view, gap: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 };
      return;
    }
    const box = svg.current!.getBoundingClientRect();
    pan.current = { view, from: [e.clientX, e.clientY], scale: Math.max(view.w / box.width, view.h / box.height) };
  };
  const move = (e: ReactPointerEvent) => {
    if (touches.current.has(e.pointerId)) touches.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch.current && touches.current.size >= 2) {
      const [a, b] = [...touches.current.values()];
      const k = pinch.current.gap / (Math.hypot(a[0] - b[0], a[1] - b[1]) || 1);
      const v = pinch.current.view;
      const w = Math.min(70, Math.max(3.5, v.w * k));
      const ratio = w / v.w;
      setView({ x: v.x + (v.w - w) / 2, y: v.y + (v.h - v.h * ratio) / 2, w, h: v.h * ratio });
      return;
    }
    if (drag.current) return follow(e.clientX, e.clientY);
    const p = pan.current;
    if (p)
      setView({
        ...p.view,
        x: p.view.x - (e.clientX - p.from[0]) * p.scale,
        y: p.view.y + (e.clientY - p.from[1]) * p.scale,
      });
  };
  const up = (e: ReactPointerEvent) => {
    touches.current.delete(e.pointerId);
    if (touches.current.size < 2) pinch.current = null;
    if (drag.current) return drop(e.clientX, e.clientY);
    const p = pan.current;
    pan.current = null;
    if (p && Math.hypot(e.clientX - p.from[0], e.clientY - p.from[1]) < 4) setSelected(null);
  };

  /** A piece can be carried from the tray straight onto the bench. */
  const carry = (e: ReactPointerEvent, shape: ShapeId) => {
    if (e.button > 0 || e.pointerType === "touch" || !canAdd(shape)) return;
    const from = world(e.clientX, e.clientY);
    drag.current = { tile: fresh(shape, from), dx: 0, dy: 0, fresh: true, moved: false, from };
    const onMove = (ev: PointerEvent) => follow(ev.clientX, ev.clientY);
    const onUp = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      carried.current = Boolean(drag.current?.moved);
      drop(ev.clientX, ev.clientY);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  /** The learner's own hand does what the pointer does, and turns a piece while it carries it. */
  const handled: Handled = {
    take: (from, x, y) => {
      const laid = placed.find((tile) => tile.id === from.getAttribute("data-tile"));
      const shape = from.getAttribute("data-shape") as ShapeId | null;
      const [wx, wy] = world(x, y);
      const tile = laid ?? (shape && canAdd(shape) ? fresh(shape, [wx, wy]) : null);
      if (!tile) return null;
      drag.current = { tile, dx: tile.x - wx, dy: tile.y - wy, fresh: !laid, moved: false, from: [wx, wy] };
      if (laid) setSelected(laid.id);
      const { radius } = SHAPES[tile.shape];
      return {
        points: tilePolygon({ ...tile, x: 0, y: 0 }).map(([a, b]) => [a / radius, -b / radius] as const),
        fill: GLAZES[tile.glaze].hex,
      };
    },
    carry: (x, y, turned) => {
      follow(x, y, turned, true);
      return inside(x, y);
    },
    lay: (x, y, turned) => {
      follow(x, y, turned, true);
      drop(x, y);
    },
    drop: () => {
      drag.current = null;
      setGhost(null);
    },
  };

  /* ---------------------------------------------------------------- files */
  const list = useMemo(() => cuttingList(all), [all]);
  const download = (kind: "svg" | "png") => {
    const name = `athar-${shop.slug}-${challenge.id}`;
    if (kind === "svg") return save(new Blob([panelSvg(all)], { type: "image/svg+xml" }), `${name}.svg`);
    const { box, scale, width, height } = panelSize(all);
    const canvas = Object.assign(document.createElement("canvas"), { width, height });
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawPanel(ctx, all, box, scale);
    canvas.toBlob((blob) => blob && save(blob, `${name}.png`), "image/png");
  };

  /* ----------------------------------------------------------------- draw */
  const face = (pts: string, id: GlazeId) => (
    <>
      <polygon points={pts} fill={GLAZES[id].hex} stroke={JOINT} strokeWidth={0.035} strokeLinejoin="round" />
      <polygon points={pts} fill="url(#zellige-sheen)" pointerEvents="none" />
    </>
  );
  const ring = (pts: string) => (
    <>
      <polygon
        points={pts}
        fill="none"
        stroke="var(--color-ivory)"
        strokeWidth={0.15}
        strokeLinejoin="round"
        pointerEvents="none"
      />
      <polygon
        points={pts}
        fill="none"
        stroke="var(--env-accent2)"
        strokeWidth={0.085}
        strokeLinejoin="round"
        pointerEvents="none"
      />
    </>
  );
  const piece = (tile: Tile) => {
    const pts = points(tilePolygon(tile));
    const on = tile.id === selected;
    const bad = clashing.has(tile.id) || spilling.has(tile.id);
    return (
      <g
        key={tile.id}
        opacity={ghost?.tile.id === tile.id ? 0.22 : 1}
        {...(tile.fixed
          ? {
              "aria-label": `${t("studio.zellige.fixed")}: ${shapeName(tile.shape)}, ${glazeName(tile.glaze)}`,
              role: "img",
            }
          : {
              role: "button",
              tabIndex: 0,
              "aria-pressed": on,
              "aria-label": t("studio.zellige.pieceAt", { shape: shapeName(tile.shape), glaze: glazeName(tile.glaze) }),
              onPointerDown: (e: ReactPointerEvent) => downOnTile(e, tile),
              "data-tile": tile.id,
              onFocus: () => setSelected(tile.id),
              className: "cursor-grab outline-none active:cursor-grabbing",
            })}
      >
        {face(pts, tile.glaze)}
        {tile.fixed && (
          <circle
            cx={tile.x}
            cy={-tile.y}
            r={0.09}
            fill="var(--color-ivory)"
            stroke={JOINT}
            strokeWidth={0.03}
            pointerEvents="none"
          />
        )}
        {bad && !ghost && (
          <polygon
            points={pts}
            fill="none"
            stroke="var(--warn)"
            strokeWidth={0.09}
            strokeDasharray="0.16 0.12"
            strokeLinejoin="round"
            pointerEvents="none"
          />
        )}
        {on && !ghost && <g aria-hidden="true">{ring(pts)}</g>}
      </g>
    );
  };
  /** The piece in the hand: drawn above everything, and it catches no pointer. */
  const inHand = () => {
    if (!ghost || (ghost.fresh && !ghost.over)) return null;
    const pts = points(tilePolygon(ghost.tile));
    return (
      <g data-held="" pointerEvents="none" aria-hidden="true">
        <polygon points={pts} fill="black" opacity={0.28} transform="translate(0.07 0.1)" />
        {face(pts, ghost.tile.glaze)}
        {ring(pts)}
        {ghost.snap && (
          <line
            x1={ghost.snap.edge.a[0]}
            y1={-ghost.snap.edge.a[1]}
            x2={ghost.snap.edge.b[0]}
            y2={-ghost.snap.edge.b[1]}
            stroke="var(--env-accent2)"
            strokeWidth={0.14}
            strokeLinecap="round"
          />
        )}
      </g>
    );
  };

  const icon = (shape: ShapeId, size = 42) => {
    const r = SHAPES[shape].radius * 1.12;
    return (
      <svg width={size} height={size} viewBox={`${-r} ${-r} ${2 * r} ${2 * r}`} aria-hidden="true" className="shrink-0">
        <polygon
          points={points(SHAPES[shape].vertices)}
          fill={GLAZES[glaze].hex}
          stroke={JOINT}
          strokeWidth={r / 22}
          strokeLinejoin="round"
        />
      </svg>
    );
  };

  return (
    <div className="relative grid lg:absolute lg:inset-0 lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:grid-rows-1">
      {/* ------------------------------------------------------------- tray */}
      <div
        data-tray=""
        className="order-2 flex gap-4 overflow-x-auto border-t border-line bg-card p-3 lg:order-1 lg:flex-col lg:gap-5 lg:overflow-y-auto lg:overflow-x-visible lg:border-e lg:border-t-0"
      >
        <div className="shrink-0">
          <p className="eyebrow mb-2">{t("studio.zellige.tray")}</p>
          {/* a piece is carried from here with the mouse held: the words on the way must not be selected */}
          <ul ref={tray} className="flex select-none gap-1.5 lg:flex-col">
            {trayShapes.map((shape) => {
              const n = left ? (left[shape] ?? 0) : null;
              return (
                <li key={shape}>
                  <Button
                    data-shape={shape}
                    off={n === 0}
                    title={names.shapes[shape]?.note ?? shapeName(shape)}
                    aria-label={`${t("studio.zellige.add", { shape: shapeName(shape) })}${n === null ? "" : ` (${t("studio.zellige.left", { n })})`}`}
                    onPointerDown={(e) => carry(e, shape)}
                    onClick={() => {
                      if (carried.current) {
                        carried.current = false;
                        return;
                      }
                      add(shape);
                    }}
                    className="flex w-[4.6rem] flex-col items-center gap-1 border border-line bg-raise p-1.5 text-center transition-colors hover:border-fg data-off:cursor-not-allowed data-off:*:opacity-40 lg:w-full lg:flex-row lg:gap-2.5 lg:text-start"
                  >
                    {icon(shape)}
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold leading-tight lg:text-sm">{shapeName(shape)}</span>
                      {n !== null && (
                        <span className="block text-xs tabular-nums text-muted">
                          {n === 0 ? t("studio.zellige.noMore") : t("studio.zellige.left", { n })}
                        </span>
                      )}
                    </span>
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="shrink-0">
          <Swatches
            name="glaze"
            label={t("studio.zellige.glazes")}
            colours={GLAZE_ORDER.map((id, i) => ({
              id,
              name: glazeName(id),
              hex: GLAZES[id].hex,
              title: `${glazeName(id)} (${i + 1})`,
            }))}
            value={glaze}
            onPick={(id) => paint(id as GlazeId)}
          />
        </div>
        <div className="mt-auto hidden text-xs leading-relaxed text-muted lg:block">
          <BenchKeys
            rows={centre ? KEYS.zellige : KEYS.zellige.filter(([, does]) => does !== "studio.zellige.around")}
          />
        </div>
      </div>

      {/* ------------------------------------------------------------ board */}
      <div className="order-1 flex min-h-0 min-w-0 flex-col lg:order-2">
        <div
          className="relative h-[calc(100dvh-25rem)] min-h-[18rem] lg:h-auto lg:min-h-0 lg:flex-1"
          style={{ background: "color-mix(in srgb, var(--env-accent) 7%, var(--bg))" }}
        >
          <svg
            ref={svg}
            tabIndex={-1}
            role="group"
            aria-label={t("studio.zellige.board")}
            className="absolute inset-0 h-full w-full touch-none select-none outline-none"
            viewBox={`${view.x} ${-(view.y + view.h)} ${view.w} ${view.h}`}
            preserveAspectRatio="xMidYMid meet"
            onPointerDown={downOnBoard}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onKeyDown={onKey}
          >
            <defs>
              <pattern id="zellige-dots" width="1" height="1" patternUnits="userSpaceOnUse">
                <circle cx="0.5" cy="0.5" r="0.035" fill="var(--fg)" opacity="0.22" />
              </pattern>
              <linearGradient id="zellige-sheen" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="white" stopOpacity="0.26" />
                <stop offset="0.45" stopColor="white" stopOpacity="0" />
                <stop offset="1" stopColor="black" stopOpacity="0.14" />
              </linearGradient>
            </defs>
            <rect x={-200} y={-200} width={400} height={400} fill="url(#zellige-dots)" />
            {frame && (
              <polygon
                points={points(frame)}
                fill="color-mix(in srgb, var(--fg) 9%, transparent)"
                stroke="var(--fg)"
                strokeOpacity={0.5}
                strokeWidth={0.05}
                strokeDasharray="0.22 0.16"
                strokeLinejoin="round"
              />
            )}
            {all.map(piece)}
            {canRepeat && !ghost && (
              // the compass: its point on the centre, its line where the copies of the piece in hand will lie
              <g fill="none" stroke="var(--color-joint)" pointerEvents="none" aria-hidden="true">
                <circle
                  cx={centre[0]}
                  cy={-centre[1]}
                  r={Math.hypot(current.x - centre[0], current.y - centre[1])}
                  stroke="var(--env-accent2)"
                  strokeWidth={0.05}
                  strokeDasharray="0.2 0.16"
                />
                <circle cx={centre[0]} cy={-centre[1]} r={0.2} strokeWidth={0.1} />
                <circle cx={centre[0]} cy={-centre[1]} r={0.2} stroke="var(--color-ivory)" strokeWidth={0.05} />
              </g>
            )}
            {inHand()}
          </svg>

          <p className="sr-only" aria-live="polite">
            {said}
          </p>
          {/* what the engine measures while you work */}
          <div className="@container pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-3">
            <div
              className="flex min-w-0 flex-wrap gap-1.5 text-xs"
              title={t("studio.zellige.measured")}
              aria-live="polite"
            >
              {frame && (
                <span className="chip bg-card">
                  {t("studio.zellige.covered", { n: Math.floor((report.covered ?? 0) * 100 + 1e-6) })}
                </span>
              )}
              <span className="chip bg-card">{t("studio.zellige.placed", { n: placed.length })}</span>
              {waiting.size > 0 && (
                <span className="chip bg-card text-muted">{t("studio.zellige.waiting", { n: waiting.size })}</span>
              )}
              {report.overlaps.length > 0 && (
                <span className="chip border-warn bg-card font-semibold text-warn">
                  {t("studio.zellige.overlaps", { n: report.overlaps.length })}
                </span>
              )}
              {spilling.size > 0 && (
                <span className="chip border-warn bg-card font-semibold text-warn">
                  {t("studio.zellige.outside", { n: spilling.size })}
                </span>
              )}
            </div>

            <div className="pointer-events-auto flex shrink-0 gap-1.5">
              <button
                type="button"
                className="tool"
                onClick={() => zoom(1 / 1.25)}
                aria-label={t("studio.zellige.zoomOut")}
                title={t("studio.zellige.zoomOut")}
              >
                <Minus size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="tool"
                onClick={() => zoom(1.25)}
                aria-label={t("studio.zellige.zoomIn")}
                title={t("studio.zellige.zoomIn")}
              >
                <Plus size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="tool"
                onClick={fit}
                aria-label={t("studio.zellige.fit")}
                title={t("studio.zellige.fit")}
              >
                <Scan size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="tool"
                onClick={() => setPanel(panel === "list" ? null : "list")}
                aria-expanded={panel === "list"}
                aria-label={t("studio.zellige.list")}
                title={t("studio.zellige.list")}
              >
                <ListChecks size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="tool whitespace-nowrap"
                onClick={() => setPanel("reveal")}
                disabled={!all.length}
                title={t("studio.zellige.revealBody")}
              >
                <FlipVertical2 size={16} aria-hidden="true" />
                {/* the name shows where the bench has room for it beside the measures, whatever the screen */}
                <span className="hidden @xl:inline">{t("studio.zellige.reveal")}</span>
                <span className="sr-only @xl:hidden">{t("studio.zellige.reveal")}</span>
              </button>
            </div>
          </div>

          {!all.length && !ghost && (
            <p className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 px-6 text-center text-sm text-muted">
              {t("studio.zellige.empty")}
            </p>
          )}

          {/* the cutting list */}
          {panel === "list" && (
            <Sheet title={t("studio.zellige.list")} note={t("studio.zellige.listBody")} onClose={() => setPanel(null)}>
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">{t("studio.zellige.piece")}</th>
                    <th scope="col">{t("studio.zellige.glaze")}</th>
                    <th scope="col" className="num">
                      {t("studio.zellige.count")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.rows.map((row) => (
                    <tr key={`${row.shape}:${row.glaze}`}>
                      <th scope="row">{shapeName(row.shape)}</th>
                      <td>
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="inline-block h-3.5 w-3.5 shrink-0"
                            style={{
                              background: GLAZES[row.glaze].hex,
                              boxShadow: "inset 0 0 0 1px rgb(0 0 0 / 0.3)",
                            }}
                          />
                          {glazeName(row.glaze)}
                        </span>
                      </td>
                      <td className="num">{row.count}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row" colSpan={2}>
                      {t("studio.zellige.total")}
                    </th>
                    <td className="num">{list.pieces}</td>
                  </tr>
                </tfoot>
              </table>
              <div className="mt-4">
                <label className="label" htmlFor="zellige-edge">
                  {t("studio.zellige.edge")}
                </label>
                <input
                  id="zellige-edge"
                  type="number"
                  inputMode="decimal"
                  min={0.5}
                  max={30}
                  step={0.5}
                  className="field field-sm w-28"
                  value={edge}
                  onChange={(e) => setEdge(Math.min(30, Math.max(0.5, Number(e.target.value) || 0.5)))}
                />
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-xs text-muted">{t("studio.zellige.area")}</dt>
                  <dd className="text-lg tabular-nums" dir="ltr">
                    {number(list.area * edge * edge, locale, 0)} cm²
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">{t("studio.zellige.panelSize")}</dt>
                  <dd className="text-lg tabular-nums" dir="ltr">
                    {number(list.width * edge, locale, 1)} × {number(list.height * edge, locale, 1)} cm
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-muted">{t("studio.zellige.estimate")}</p>
              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm justify-start!"
                  disabled={!all.length}
                  onClick={() => download("svg")}
                >
                  <Download size={15} aria-hidden="true" />
                  {t("studio.zellige.svg")}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm justify-start!"
                  disabled={!all.length}
                  onClick={() => download("png")}
                >
                  <Download size={15} aria-hidden="true" />
                  {t("studio.zellige.png")}
                </button>
              </div>
            </Sheet>
          )}

          {/* where the coach's column stands below the bench, the model stays in sight in its corner */}
          {model && panel !== "model" && (
            <button
              type="button"
              className="absolute bottom-3 start-3 w-24 bg-card/90 p-1.5 lg:hidden"
              onClick={() => setPanel("model")}
              aria-label={`${t("studio.book.model")}: ${model.title}`}
            >
              <Plate picture={model.picture} className="w-full" />
            </button>
          )}
          {model && panel === "model" && (
            <Sheet title={model.title} onClose={() => setPanel(null)}>
              <ModelPlate model={model} />
            </Sheet>
          )}

          {panel === "reveal" && <GlazedView tiles={all} onClose={() => setPanel(null)} />}
        </div>

        {/* the piece in hand: always the same place, so nothing on the bench is ever covered */}
        <div
          className="@container flex h-12 shrink-0 items-center gap-1.5 border-t border-line bg-card px-3"
          role="toolbar"
          aria-label={t("studio.zellige.selected")}
        >
          {current ? (
            <>
              <span className="me-1 min-w-0 truncate text-sm font-semibold">{shapeName(current.shape)}</span>
              <button
                type="button"
                className="tool"
                onClick={() => turn(1)}
                aria-label={t("studio.zellige.turnLeft")}
                title={`${t("studio.zellige.turnLeft")} (Shift+R)`}
              >
                <RotateCcw size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="tool"
                onClick={() => turn(-1)}
                aria-label={t("studio.zellige.turnRight")}
                title={`${t("studio.zellige.turnRight")} (R)`}
              >
                <RotateCw size={16} aria-hidden="true" />
              </button>
              <Button
                className="tool"
                onClick={copy}
                off={!canAdd(current.shape)}
                aria-label={t("studio.zellige.copy")}
                title={t("studio.zellige.copy")}
              >
                <Copy size={16} aria-hidden="true" />
              </Button>
              {centre && (
                <Button
                  className="tool whitespace-nowrap"
                  onClick={repeat}
                  off={!canRepeat}
                  title={`${t("studio.zellige.around")} (A)`}
                >
                  <AroundSign />
                  <span className="hidden @xl:inline">{t("studio.zellige.around")}</span>
                  <span className="sr-only @xl:hidden">{t("studio.zellige.around")}</span>
                </Button>
              )}
              <button
                type="button"
                className="tool"
                onClick={remove}
                aria-label={t("studio.zellige.remove")}
                title={`${t("studio.zellige.remove")} (Delete)`}
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </>
          ) : (
            <p className="truncate text-xs text-muted">{t("studio.zellige.board")}</p>
          )}
          <button
            type="button"
            className="tool ms-auto whitespace-nowrap"
            onClick={() => {
              setPanel(null);
              setByHand(!byHand);
            }}
            aria-pressed={byHand}
            title={t("studio.gesture.byHand")}
          >
            <HandIcon size={16} aria-hidden="true" />
            <span className="hidden @md:inline">{t("studio.gesture.byHand")}</span>
            <span className="sr-only @md:hidden">{t("studio.gesture.byHand")}</span>
          </button>
        </div>

        {byHand && (
          <BenchHand
            glaze={{
              one: shop.craft?.environment.accent ?? PAINT.terra,
              two: shop.craft?.environment.accent2 ?? PAINT.gold,
            }}
            handled={handled}
            onClose={() => setByHand(false)}
          />
        )}
      </div>
    </div>
  );
}

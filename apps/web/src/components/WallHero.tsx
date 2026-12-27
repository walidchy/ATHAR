"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTheme } from "@/components/Providers";
import { LevelStar } from "@/components/ui";
import { useT } from "@/i18n/client";
import { PAINT, PLASTER } from "@/lib/paint";
import type { Level } from "@/lib/types";
import { refuseWebgl, useWebgl } from "@/lib/webgl";
import { buildField, draftLines, hash, hexToLinear, PITCH, type Rgb } from "@/lib/wall/pattern";
import { DAY, NIGHT, WallRenderer, type WallView } from "@/lib/wall/renderer";

export interface WallCraft {
  slug: string;
  name: string;
  level: Level;
  place: string;
}

const lin = hexToLinear;
const TILE = { ivory: lin(PAINT.bone), pearl: lin(PAINT.pearl), black: lin(PAINT.manganese), sand: lin(PAINT.sand) };
const HEART: Record<Level, Rgb> = {
  named: lin(PAINT.terra),
  sourced: lin(PAINT.saffron),
  recorded: lin(PAINT.cobalt),
  taught: lin(PAINT.emerald),
};
const FOV_HALF = Math.tan(0.3);

/** Spread the crafts over the wall so the glazed ones are not all in one corner. */
function seat(crafts: readonly WallCraft[], wide: boolean) {
  const n = Math.max(crafts.length, 1);
  const cols = Math.max(2, Math.ceil(Math.sqrt(n * (wide ? 4 / 3 : 3 / 4))));
  const rows = Math.max(2, Math.ceil(n / cols));
  const cells: [number, number][] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) cells.push([i, j]);
  cells.sort((a, b) => hash(a[0] * 3.7 + 1, a[1] * 5.3 + 2) - hash(b[0] * 3.7 + 1, b[1] * 5.3 + 2));
  const at = new Map<string, WallCraft>();
  // the seats are shuffled, the crafts are not: a craft keeps its place from one visit to the next
  const order = [...crafts].sort((a, b) => a.slug.localeCompare(b.slug));
  order.forEach((craft, k) => at.set(cells[k].join(","), craft));
  return { cols, rows, at };
}

export function WallHero({ crafts }: { crafts: WallCraft[] }) {
  const { t, dir } = useT();
  const { theme } = useTheme();
  const router = useRouter();
  const canvas = useRef<HTMLCanvasElement>(null);
  const supported = useWebgl();
  const [tip, setTip] = useState<{ x: number; y: number; craft: WallCraft | null } | null>(null);
  const sorted = useMemo(() => [...crafts].sort((a, b) => a.name.localeCompare(b.name)), [crafts]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const night = theme === "dark";
    let renderer: WallRenderer;
    try {
      renderer = new WallRenderer(el, { ...(night ? NIGHT : DAY), plaster: lin(night ? PLASTER.night : PLASTER.day) });
    } catch {
      return refuseWebgl();
    }
    const rtl = dir === "rtl";
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let layout = { cols: 0, rows: 0, at: new Map<string, WallCraft>() };
    const view: WallView = {
      eye: [0, 0, 40],
      target: [0, 0, 0],
      lamp: [0, 0, 6],
      flip: still ? 2 : 0,
      hover: { x: 0, y: 0, strength: 0, radius: 3.4 },
    };
    let hoverGoal = 0;
    let started = 0;

    const build = () => {
      const wide = el.clientWidth / Math.max(el.clientHeight, 1) >= 1.15;
      const next = seat(crafts, wide);
      if (next.cols !== layout.cols || next.rows !== layout.rows) {
        layout = next;
        const { cols, rows, at } = layout;
        const span = (cols - 1) * PITCH || 1;
        renderer.setTiles(
          buildField({
            cols: [0, cols - 1],
            rows: [0, rows - 1],
            style: (i, j) => {
              const craft = at.get(`${i},${j}`);
              return {
                heart: craft ? HEART[craft.level] : TILE.ivory,
                raw: craft?.level === "named",
                point: TILE.ivory,
                almond: TILE.black,
                saft: [TILE.pearl, TILE.sand],
              };
            },
            // a place with no craft keeps its bare plaster: the wall is not finished
            laid: (x, y, role) => role !== "heart" || at.has(`${Math.round(x / PITCH)},${Math.round(y / PITCH)}`),
            delay: (x, y) =>
              Math.max(0, Math.min(0.8, ((rtl ? span - x : x) / span) * 0.62 + (y / (rows * PITCH)) * 0.18)),
          }),
        );
        const drafted: [number, number][] = [];
        // the pencil draft of the next columns: it fades before it reaches the words
        for (let j = -1; j <= rows; j++) for (let k = 1; k <= 4; k++) drafted.push([rtl ? cols - 1 + k : -k, j]);
        const edge = rtl ? (cols - 0.5) * PITCH : -0.5 * PITCH;
        if (rtl) renderer.setDraft(draftLines(drafted), -(edge + 0.1 * PITCH), -(edge + 3.3 * PITCH), -1);
        else renderer.setDraft(draftLines(drafted), edge - 0.1 * PITCH, edge - 3.3 * PITCH, 1);
      }
      const { cols, rows } = layout;
      const aspect = el.clientWidth / Math.max(el.clientHeight, 1);
      const share = wide ? 0.56 : 0.94; // how much of the width the laid part may take
      const d = Math.max((rows * PITCH) / 2 / (FOV_HALF * 0.9), (cols * PITCH) / 2 / (share * FOV_HALF * aspect));
      const cx = ((cols - 1) * PITCH) / 2;
      const cy = ((rows - 1) * PITCH) / 2;
      const shift = wide ? 0.4 * d * FOV_HALF * aspect * (rtl ? 1 : -1) : 0;
      view.target = [cx + shift, cy, 0];
      view.eye = [cx + shift + (rtl ? 0.09 : -0.09) * d, cy - 0.3 * d, d];
      if (!view.lamp[0] && !view.lamp[1]) view.lamp = [cx + (rtl ? -6 : 6), cy + 5, 7];
    };

    const paint = (now: number) => {
      frame = 0;
      if (!started) started = now;
      let again = false;
      if (view.flip < 1.12) {
        view.flip = Math.min(1.12, ((now - started) / 2600) * 1.12);
        again = true;
      }
      const h = view.hover!;
      if (Math.abs(h.strength - hoverGoal) > 0.01) {
        h.strength += (hoverGoal - h.strength) * 0.22;
        again = true;
      } else h.strength = hoverGoal;
      renderer.render(view);
      if (again) frame = requestAnimationFrame(paint);
    };
    const ask = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };

    const fit = () => {
      renderer.resize(Math.min(window.devicePixelRatio || 1, 1.5));
      build();
      ask();
    };
    const watcher = new ResizeObserver(fit);
    watcher.observe(el);
    fit();

    const cellAt = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      const [wx, wy] = renderer.unproject(e.clientX - box.left, e.clientY - box.top, view);
      const i = Math.round(wx / PITCH);
      const j = Math.round(wy / PITCH);
      const inside =
        i >= 0 && j >= 0 && i < layout.cols && j < layout.rows && Math.hypot(wx - i * PITCH, wy - j * PITCH) < 1.35;
      return { wx, wy, i, j, inside };
    };
    const move = (e: PointerEvent) => {
      const { wx, wy, i, j, inside } = cellAt(e);
      view.lamp = [wx, wy, night ? 5 : 7];
      if (inside) {
        view.hover = { ...view.hover!, x: i * PITCH, y: j * PITCH };
        hoverGoal = 1;
        const [px, py] = renderer.project(i * PITCH, j * PITCH + 1.5, 0.4);
        setTip({ x: px, y: py, craft: layout.at.get(`${i},${j}`) ?? null });
        el.style.cursor = "pointer";
      } else {
        hoverGoal = 0;
        el.style.cursor = "";
        if (e.pointerType === "mouse") setTip(null);
      }
      ask();
    };
    const leave = () => {
      hoverGoal = 0;
      el.style.cursor = "";
      setTip(null);
      ask();
    };
    const click = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return; // on touch the label that appears is the link
      const { i, j, inside } = cellAt(e);
      if (!inside) return;
      const craft = layout.at.get(`${i},${j}`);
      router.push(craft ? `/crafts/${craft.slug}` : "/contribute");
    };
    // a weak machine can take the drawing surface back: the plain stars take over
    const lost = (e: Event) => {
      e.preventDefault();
      refuseWebgl();
    };
    el.addEventListener("webglcontextlost", lost);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerdown", move);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("pointerup", click);
    return () => {
      watcher.disconnect();
      cancelAnimationFrame(frame);
      el.removeEventListener("webglcontextlost", lost);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", move);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointerup", click);
      renderer.dispose();
    };
  }, [crafts, theme, dir, router]);

  if (!supported) {
    return (
      <ul className="grid grid-cols-6 gap-2 p-6 sm:grid-cols-8" aria-label={t("landing.hero.listLabel")}>
        {sorted.map((c) => (
          <li key={c.slug}>
            <Link href={`/crafts/${c.slug}`} title={c.name} className="block transition-transform hover:scale-110">
              <LevelStar level={c.level} size={44} style={{ width: "100%", height: "auto" }} />
              <span className="sr-only">{c.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
      <canvas
        ref={canvas}
        className="block h-full w-full touch-pan-y"
        role="img"
        aria-label={t("landing.hero.wallLabel")}
      />
      {tip && (
        <Link
          href={tip.craft ? `/crafts/${tip.craft.slug}` : "/contribute"}
          tabIndex={-1}
          className="cut cut-sm absolute z-10 max-w-60 -translate-x-1/2 -translate-y-full bg-char px-3 py-2 text-sm text-ivory"
          style={{ left: tip.x, top: tip.y }}
        >
          {tip.craft ? (
            <>
              <span className="block font-semibold">{tip.craft.name}</span>
              <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-ivory/80">
                <span className="flex items-center gap-1.5">
                  <LevelStar level={tip.craft.level} size={12} onDark />
                  {t(`level.${tip.craft.level}`)}
                </span>
                {tip.craft.place && <span>{tip.craft.place}</span>}
              </span>
            </>
          ) : (
            <span>{t("landing.hero.emptyPlace")}</span>
          )}
        </Link>
      )}
      {/* the same wall for people who do not use a pointer */}
      <ul className="sr-only" aria-label={t("landing.hero.listLabel")}>
        {sorted.map((c) => (
          <li key={c.slug}>
            <Link href={`/crafts/${c.slug}`}>
              {c.name}, {t(`level.${c.level}`)}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

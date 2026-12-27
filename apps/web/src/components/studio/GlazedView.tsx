"use client";

import { useLayoutEffect, useRef } from "react";
import { X } from "lucide-react";
import { useTheme } from "@/components/Providers";
import { useVisit } from "@/components/studio/Sheet";
import { useT } from "@/i18n/client";
import { PLASTER } from "@/lib/paint";
import { hexToLinear, type WallTile } from "@/lib/wall/pattern";
import { DAY, NIGHT, WallRenderer, type WallView } from "@/lib/wall/renderer";
import { refuseWebgl, useWebgl } from "@/lib/webgl";
import { GLAZES, tilePolygon, type Tile } from "@/lib/zellige/engine";
import { panelBox, panelSvg } from "@/lib/zellige/panel";

/**
 * Zellige is assembled face down: the setter works on the clay backs and sees the
 * glaze only when the panel is lifted. This plays that moment with the learner's own panel.
 */
export function GlazedView({ tiles, onClose }: { tiles: readonly Tile[]; onClose: () => void }) {
  const { t } = useT();
  const { theme } = useTheme();
  const canvas = useRef<HTMLCanvasElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const flat = !useWebgl();

  useVisit(close);

  // before the browser paints: a canvas nothing was drawn on yet is a black hole in the bench
  useLayoutEffect(() => {
    const el = canvas.current;
    if (!el || flat) return;
    const night = theme === "dark";
    let renderer: WallRenderer;
    try {
      renderer = new WallRenderer(el, {
        ...(night ? NIGHT : DAY),
        plaster: hexToLinear(night ? PLASTER.night : PLASTER.day),
      });
    } catch {
      return refuseWebgl();
    }
    const [minX, minY, maxX, maxY] = panelBox(tiles, null);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const reach = Math.max(1, ...tiles.map((tile) => Math.hypot(tile.x - cx, tile.y - cy)));
    // the panel turns over from its heart outwards, as a setter would read it
    const wall: WallTile[] = tiles.map((tile) => ({
      verts: tilePolygon(tile),
      color: hexToLinear(GLAZES[tile.glaze].hex),
      raw: false,
      role: "free",
      cell: [0, 0],
      delay: 0.08 + 0.8 * (Math.hypot(tile.x - cx, tile.y - cy) / reach),
    }));
    renderer.setTiles(wall);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const view: WallView = {
      eye: [cx, cy, 20],
      target: [cx, cy, 0],
      lamp: [cx + 3, cy + 3, night ? 5 : 7],
      flip: still ? 2 : 0,
      hover: { x: cx, y: cy, strength: 0, radius: 3 },
    };
    let frame = 0;
    let alive = true;
    const started = performance.now();
    const place = () => {
      renderer.resize(Math.min(window.devicePixelRatio || 1, 2));
      const aspect = el.clientWidth / Math.max(1, el.clientHeight);
      const half = Math.max((maxY - minY) / 2 + 1.2, ((maxX - minX) / 2 + 1.2) / aspect);
      const d = half / Math.tan(renderer.fov / 2);
      view.eye = [cx - 0.05 * d, cy - 0.16 * d, d];
    };
    const draw = (now: number) => {
      if (!alive) return;
      place();
      if (view.flip < 1.2) view.flip = Math.min(1.2, ((now - started - 500) / 2400) * 1.2);
      renderer.render(view);
      frame = requestAnimationFrame(draw);
    };
    draw(started);
    const onMove = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      const [wx, wy] = renderer.unproject(e.clientX - box.left, e.clientY - box.top, view);
      view.lamp = [wx, wy, night ? 5 : 7];
    };
    const lost = (e: Event) => {
      e.preventDefault();
      refuseWebgl();
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("webglcontextlost", lost);
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("webglcontextlost", lost);
      renderer.dispose();
    };
  }, [tiles, theme, flat]);

  return (
    <div
      className="absolute inset-0 z-20 bg-bg"
      role="dialog"
      aria-modal="true"
      aria-label={t("studio.zellige.reveal")}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
        // the view covers the bench, and closing it is all there is to do here
        if (e.key === "Tab") e.preventDefault();
        e.stopPropagation();
      }}
    >
      {flat ? (
        <div className="grid h-full place-items-center p-10">
          {/* the engine's own drawing of the panel, built here from numbers only */}
          <div
            className="max-h-full max-w-full [&>svg]:h-auto [&>svg]:max-h-[70vh] [&>svg]:w-full"
            dangerouslySetInnerHTML={{ __html: panelSvg(tiles, { background: "transparent" }) }}
          />
        </div>
      ) : (
        <canvas ref={canvas} className="h-full w-full" aria-hidden="true" />
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 p-4">
        <p className="max-w-md bg-card/90 p-3 text-sm">
          {flat ? t("studio.zellige.noWebgl") : t("studio.zellige.revealBody")}
        </p>
      </div>
      <button
        ref={close}
        type="button"
        onClick={onClose}
        className="absolute end-3 top-3 inline-flex items-center gap-1.5 border border-line bg-card px-3 py-2 text-sm font-semibold hover:border-fg"
      >
        <X size={16} aria-hidden="true" />
        {t("nav.close")}
      </button>
    </div>
  );
}

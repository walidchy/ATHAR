"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  RotateCcw,
  RotateCw,
  Save,
  ShieldAlert,
  Trash2,
  Undo2,
  Redo2,
  AlertTriangle,
  Sparkles,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export type ShapeType = "square" | "triangle" | "diamond" | "hexagon" | "octagon" | "star8";
export type SymmetryMode = "none" | "4-fold" | "8-fold";

export interface ZelligePiece {
  id: string;
  shape: ShapeType;
  x: number;
  y: number;
  rotation: number;
  color: string;
  size: number;
}

const PALETTE = [
  { name: "Atlas Emerald", hex: "#27594D" },
  { name: "Fez Cobalt", hex: "#1E4B7A" },
  { name: "Terracotta", hex: "#A65C39" },
  { name: "Warm Ochre", hex: "#B58B50" },
  { name: "Ivory Glaze", hex: "#F5EFE4" },
  { name: "Charcoal", hex: "#201B15" },
];

const SHAPES: { id: ShapeType; label: string }[] = [
  { id: "star8", label: "Khatam 8-Star" },
  { id: "octagon", label: "Octagon" },
  { id: "square", label: "Square" },
  { id: "diamond", label: "Rhombus" },
  { id: "hexagon", label: "Hexagon" },
  { id: "triangle", label: "Triangle" },
];

const CHALLENGES = [
  {
    id: "khatam-center",
    title: "Challenge 1: Khatam Star Center",
    desc: "Place at least 4 pieces using 2+ traditional colors and include an 8-point Khatam star (or a square rotated 45°) with zero overlaps.",
  },
  {
    id: "symmetry-rosette",
    title: "Challenge 2: Symmetry Rosette",
    desc: "Enable 4-fold or 8-fold symmetry, combine 2+ distinct shapes and 2+ colors, and place at least 8 clean pieces.",
  },
  {
    id: "free",
    title: "Free Creative Mode",
    desc: "Compose original Moroccan geometric patterns, save them to your portfolio, or export clean SVG artwork.",
  },
];

function regularPolygonPoints(sides: number, radius: number, phaseDeg = 0): string {
  const pts: string[] = [];
  for (let i = 0; i < sides; i++) {
    const a = ((i * 360) / sides + phaseDeg) * (Math.PI / 180);
    pts.push(`${(Math.cos(a) * radius).toFixed(1)},${(Math.sin(a) * radius).toFixed(1)}`);
  }
  return pts.join(" ");
}

function star8Points(outerR: number, innerR: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * 22.5 - 90) * (Math.PI / 180);
    pts.push(`${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`);
  }
  return pts.join(" ");
}

function PieceSVG({ piece, selected }: { piece: ZelligePiece; selected?: boolean }) {
  const r = piece.size;
  const stroke = selected ? "#E8CBA1" : "#201B15";
  const sw = selected ? 2.6 : 1.1;
  const transform = `translate(${piece.x} ${piece.y}) rotate(${piece.rotation})`;

  if (piece.shape === "square") {
    return (
      <g transform={transform}>
        <rect x={-r * 0.72} y={-r * 0.72} width={r * 1.44} height={r * 1.44} fill={piece.color} stroke={stroke} strokeWidth={sw} />
      </g>
    );
  }
  if (piece.shape === "diamond") {
    return (
      <g transform={transform}>
        <polygon points={`0,${-r} ${r * 0.62},0 0,${r} ${-r * 0.62},0`} fill={piece.color} stroke={stroke} strokeWidth={sw} />
      </g>
    );
  }
  if (piece.shape === "triangle") {
    return (
      <g transform={transform}>
        <polygon points={regularPolygonPoints(3, r, -90)} fill={piece.color} stroke={stroke} strokeWidth={sw} />
      </g>
    );
  }
  if (piece.shape === "hexagon") {
    return (
      <g transform={transform}>
        <polygon points={regularPolygonPoints(6, r, 0)} fill={piece.color} stroke={stroke} strokeWidth={sw} />
      </g>
    );
  }
  if (piece.shape === "octagon") {
    return (
      <g transform={transform}>
        <polygon points={regularPolygonPoints(8, r, 22.5)} fill={piece.color} stroke={stroke} strokeWidth={sw} />
      </g>
    );
  }
  return (
    <g transform={transform}>
      <polygon points={star8Points(r, r * 0.56)} fill={piece.color} stroke={stroke} strokeWidth={sw} />
    </g>
  );
}

const GRID_STEP = 20;
const CANVAS_HALF = 200;

export default function ZelligeStudio() {
  const { user } = useAuth();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [challengeId, setChallengeId] = useState("khatam-center");
  const [selectedShape, setSelectedShape] = useState<ShapeType>("star8");
  const [selectedColor, setSelectedColor] = useState(PALETTE[0].hex);
  const [rotation, setRotation] = useState(0);
  const [symmetry, setSymmetry] = useState<SymmetryMode>("4-fold");
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [pieceSize, setPieceSize] = useState(26);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [history, setHistory] = useState<ZelligePiece[][]>([
    [
      { id: "init-1", shape: "star8", x: 0, y: 0, rotation: 0, color: "#27594D", size: 34 },
    ],
  ]);
  const [histIndex, setHistIndex] = useState(0);
  const pieces = history[histIndex];

  const [validation, setValidation] = useState<any>(null);
  const [validating, setValidating] = useState(false);
  const [saveTitle, setSaveTitle] = useState("My Zellige Pattern");
  const [saveMsg, setSaveMsg] = useState("");
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showHint, setShowHint] = useState(false);

  const commitPieces = (next: ZelligePiece[]) => {
    const sliced = history.slice(0, histIndex + 1);
    sliced.push(next);
    setHistory(sliced);
    setHistIndex(sliced.length - 1);
    setValidation(null);
  };

  const snap = (v: number) => (snapToGrid ? Math.round(v / GRID_STEP) * GRID_STEP : Math.round(v));

  const placeAt = (rawX: number, rawY: number) => {
    const x = snap(rawX);
    const y = snap(rawY);
    const newOnes: ZelligePiece[] = [];
    const baseId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    if (symmetry === "none" || (x === 0 && y === 0)) {
      newOnes.push({ id: baseId, shape: selectedShape, x, y, rotation, color: selectedColor, size: pieceSize });
    } else {
      const folds = symmetry === "8-fold" ? 8 : 4;
      for (let k = 0; k < folds; k++) {
        const ang = (k * 360) / folds;
        const rad = (ang * Math.PI) / 180;
        const rx = Math.round(x * Math.cos(rad) - y * Math.sin(rad));
        const ry = Math.round(x * Math.sin(rad) + y * Math.cos(rad));
        // Avoid duplicates
        if (!newOnes.some((p) => Math.hypot(p.x - rx, p.y - ry) < 4)) {
          newOnes.push({
            id: `${baseId}-${k}`,
            shape: selectedShape,
            x: rx,
            y: ry,
            rotation: (rotation + ang) % 360,
            color: selectedColor,
            size: pieceSize,
          });
        }
      }
    }
    commitPieces([...pieces, ...newOnes]);
  };

  const handleCanvasClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * (CANVAS_HALF * 2) - CANVAS_HALF;
    const ny = ((e.clientY - rect.top) / rect.height) * (CANVAS_HALF * 2) - CANVAS_HALF;
    placeAt(nx, ny);
  };

  const undo = () => { if (histIndex > 0) setHistIndex(histIndex - 1); };
  const redo = () => { if (histIndex < history.length - 1) setHistIndex(histIndex + 1); };
  const reset = () => {
    commitPieces([{ id: "init-1", shape: "star8", x: 0, y: 0, rotation: 0, color: "#27594D", size: 34 }]);
    setSelectedId(null);
    setSaveMsg("");
  };
  const deleteSelected = () => {
    if (!selectedId) return;
    commitPieces(pieces.filter((p) => p.id !== selectedId));
    setSelectedId(null);
  };

  const runValidate = async () => {
    setValidating(true);
    setSaveMsg("");
    try {
      const report = await apiFetch("/workshops/zellige-studio/validate", {
        method: "POST",
        body: JSON.stringify({
          challenge_id: challengeId,
          hints_used: hintsUsed,
          state_json: {
            symmetryMode: symmetry,
            pieces,
          },
        }),
      });
      setValidation(report);
    } catch (e: any) {
      setSaveMsg(`Validation error: ${e.message}`);
    } finally {
      setValidating(false);
    }
  };

  const saveProject = async () => {
    if (!user) {
      setSaveMsg("Sign in to save designs to your learning portfolio.");
      return;
    }
    try {
      await apiFetch("/projects", {
        method: "POST",
        body: JSON.stringify({
          simulation_slug: "zellige-studio",
          title: saveTitle.trim() || "Untitled Zellige Design",
          challenge_id: challengeId,
          score: validation?.score ?? 0,
          state_json: { symmetryMode: symmetry, pieces },
        }),
      });
      setSaveMsg("Saved to your ATHAR learning portfolio.");
    } catch (e: any) {
      setSaveMsg(`Save failed: ${e.message}`);
    }
  };

  const exportSVG = () => {
    if (!svgRef.current) return;
    const blob = new Blob([svgRef.current.outerHTML], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${saveTitle.replace(/[^a-z0-9-_]+/gi, "-").toLowerCase() || "zellige"}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeChallenge = useMemo(
    () => CHALLENGES.find((c) => c.id === challengeId) || CHALLENGES[0],
    [challengeId]
  );

  return (
    <div className="space-y-5">
      {/* Safety / Limitation Banner */}
      <div className="rounded-lg border border-[var(--athar-warning)]/40 bg-[var(--athar-warning)]/10 px-4 py-3 text-xs flex items-start gap-2.5">
        <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--athar-warning)] mt-0.5" />
        <span>
          <strong>Geometric Design Practice Only:</strong> This studio teaches symmetry, proportion, and Moroccan Zellige palette harmony. It does not simulate physical clay cutting (<em>menqach</em>) or mortar installation.
        </span>
      </div>

      {/* Challenge Selector */}
      <div className="flex flex-wrap gap-2">
        {CHALLENGES.map((c) => (
          <button
            key={c.id}
            onClick={() => { setChallengeId(c.id); setValidation(null); }}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold border transition-colors ${
              challengeId === c.id
                ? "bg-[var(--athar-atlas)] text-[#FBF7F0] border-[var(--athar-atlas)]"
                : "border-[var(--athar-border)] hover:bg-[var(--athar-surface-muted)]"
            }`}
          >
            {c.title}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left Tools */}
        <aside className="lg:col-span-3 athar-card p-4 space-y-5">
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--athar-ink-muted)]">Shapes</h3>
            <div className="grid grid-cols-2 gap-1.5">
              {SHAPES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSelectedShape(s.id)}
                  className={`rounded-md border px-2 py-2 text-xs font-medium transition-colors ${
                    selectedShape === s.id
                      ? "border-[var(--athar-atlas)] bg-[var(--athar-atlas)]/15 text-[var(--athar-atlas)]"
                      : "border-[var(--athar-border)] hover:bg-[var(--athar-surface-muted)]"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--athar-ink-muted)]">Traditional Palette</h3>
            <div className="grid grid-cols-3 gap-2">
              {PALETTE.map((c) => (
                <button
                  key={c.hex}
                  onClick={() => setSelectedColor(c.hex)}
                  title={c.name}
                  className={`h-8 rounded-md border-2 transition-transform ${
                    selectedColor === c.hex ? "border-[var(--athar-ink)] scale-105" : "border-transparent"
                  }`}
                  style={{ backgroundColor: c.hex }}
                  aria-label={`Select color ${c.name}`}
                />
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--athar-ink-muted)]">Symmetry</h3>
            <div className="flex gap-1.5">
              {(["none", "4-fold", "8-fold"] as SymmetryMode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => setSymmetry(m)}
                  className={`flex-1 rounded-md border py-1.5 text-[11px] font-semibold capitalize ${
                    symmetry === m
                      ? "bg-[var(--athar-terracotta)] text-white border-[var(--athar-terracotta)]"
                      : "border-[var(--athar-border)]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span>Rotation</span>
              <span className="font-mono font-semibold">{rotation}°</span>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setRotation((r) => (r - 15 + 360) % 360)} className="athar-btn-outline rounded p-1.5" aria-label="Rotate left">
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <input
                type="range"
                min={0}
                max={345}
                step={15}
                value={rotation}
                onChange={(e) => setRotation(Number(e.target.value))}
                className="flex-1 accent-[var(--athar-atlas)]"
              />
              <button onClick={() => setRotation((r) => (r + 15) % 360)} className="athar-btn-outline rounded p-1.5" aria-label="Rotate right">
                <RotateCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span>Tile Size</span>
              <span className="font-mono">{pieceSize}px</span>
            </div>
            <input
              type="range"
              min={14}
              max={42}
              value={pieceSize}
              onChange={(e) => setPieceSize(Number(e.target.value))}
              className="w-full accent-[var(--athar-atlas)]"
            />
          </div>

          <div className="flex flex-col gap-1.5 text-xs">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={snapToGrid} onChange={(e) => setSnapToGrid(e.target.checked)} />
              Snap to geometric grid
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} />
              Show construction axes
            </label>
          </div>
        </aside>

        {/* Center Interactive SVG Canvas */}
        <section className="lg:col-span-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              <button onClick={undo} disabled={histIndex === 0} className="athar-btn-outline rounded-md px-2.5 py-1.5 text-xs inline-flex items-center gap-1 disabled:opacity-40">
                <Undo2 className="h-3.5 w-3.5" /> Undo
              </button>
              <button onClick={redo} disabled={histIndex >= history.length - 1} className="athar-btn-outline rounded-md px-2.5 py-1.5 text-xs inline-flex items-center gap-1 disabled:opacity-40">
                <Redo2 className="h-3.5 w-3.5" /> Redo
              </button>
              {selectedId && (
                <button onClick={deleteSelected} className="rounded-md border border-[var(--athar-danger)]/50 px-2.5 py-1.5 text-xs text-[var(--athar-danger)] inline-flex items-center gap-1">
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              )}
              <button onClick={reset} className="athar-btn-outline rounded-md px-2.5 py-1.5 text-xs">
                Reset
              </button>
            </div>
            <span className="text-xs text-[var(--athar-ink-muted)] font-mono">{pieces.length} pieces</span>
          </div>

          <div className="athar-card overflow-hidden p-3 bg-[#EDE4D3] dark:bg-[#1E1914]">
            <svg
              ref={svgRef}
              viewBox={`${-CANVAS_HALF} ${-CANVAS_HALF} ${CANVAS_HALF * 2} ${CANVAS_HALF * 2}`}
              onClick={handleCanvasClick}
              className="w-full aspect-square cursor-crosshair rounded-lg bg-[#FAF5EB]"
              role="application"
              aria-label="Zellige geometric pattern canvas — click to place tiles"
            >
              {showGrid && (
                <g stroke="#B58B50" strokeOpacity="0.25" strokeWidth="0.6">
                  {Array.from({ length: 19 }).map((_, i) => {
                    const pos = (i - 9) * GRID_STEP;
                    return (
                      <React.Fragment key={i}>
                        <line x1={pos} y1={-CANVAS_HALF} x2={pos} y2={CANVAS_HALF} />
                        <line x1={-CANVAS_HALF} y1={pos} x2={CANVAS_HALF} y2={pos} />
                      </React.Fragment>
                    );
                  })}
                  <line x1={-CANVAS_HALF} y1={0} x2={CANVAS_HALF} y2={0} stroke="#A65C39" strokeOpacity="0.45" strokeDasharray="4 4" />
                  <line x1={0} y1={-CANVAS_HALF} x2={0} y2={CANVAS_HALF} stroke="#A65C39" strokeOpacity="0.45" strokeDasharray="4 4" />
                  <circle cx={0} cy={0} r={80} fill="none" stroke="#27594D" strokeOpacity="0.3" strokeDasharray="3 3" />
                  <circle cx={0} cy={0} r={140} fill="none" stroke="#27594D" strokeOpacity="0.25" strokeDasharray="3 3" />
                </g>
              )}
              {pieces.map((p) => (
                <g
                  key={p.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedId(p.id);
                  }}
                  style={{ cursor: "pointer" }}
                >
                  <PieceSVG piece={p} selected={p.id === selectedId} />
                </g>
              ))}
            </svg>
            <p className="mt-2 text-center text-[11px] text-[#5C5347]">
              Click anywhere on the canvas to place the active shape ({symmetry} symmetry). Click an existing tile to select & remove it.
            </p>
          </div>
        </section>

        {/* Right Objectives, Validation & Save */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="athar-card p-4 space-y-3">
            <h3 className="text-sm font-bold">{activeChallenge.title}</h3>
            <p className="text-xs leading-relaxed text-[var(--athar-ink-muted)]">{activeChallenge.desc}</p>

            <div className="flex flex-col gap-2 pt-1">
              <button
                onClick={runValidate}
                disabled={validating}
                className="athar-btn-primary w-full rounded-md py-2 text-xs font-semibold"
              >
                {validating ? "Validating..." : "Validate Pattern (Deterministic)"}
              </button>
              <button
                onClick={() => { setShowHint(true); setHintsUsed((h) => h + 1); }}
                className="athar-btn-outline w-full rounded-md py-1.5 text-xs font-medium inline-flex items-center justify-center gap-1"
              >
                <Sparkles className="h-3.5 w-3.5" /> Show Geometry Hint
              </button>
            </div>

            {showHint && (
              <div className="rounded-md bg-[var(--athar-surface-muted)] p-3 text-[11px] leading-relaxed text-[var(--athar-ink-muted)]">
                Try placing a <strong>Square</strong> or <strong>Rhombus</strong> around 80px from center with <strong>4-fold</strong> or <strong>8-fold</strong> symmetry active and switch colors between Cobalt and Ivory for classic contrast.
              </div>
            )}

            {validation && (
              <div className="space-y-2.5 border-t border-[var(--athar-border)] pt-3">
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold ${validation.passed ? "text-[var(--athar-success)]" : "text-[var(--athar-warning)]"}`}>
                    {validation.passed ? "Challenge Passed" : "Needs Refinement"}
                  </span>
                  <span className="font-mono text-sm font-bold">{validation.score}%</span>
                </div>
                <ul className="space-y-1.5 text-[11px]">
                  {validation.checks?.map((ch: any) => (
                    <li key={ch.id} className="flex items-start gap-1.5">
                      {ch.passed ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--athar-success)] mt-0.5" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--athar-warning)] mt-0.5" />
                      )}
                      <div>
                        <p className="font-medium">{ch.label}</p>
                        <p className="text-[var(--athar-ink-muted)]">{ch.detail}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="athar-card p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--athar-ink-muted)]">Save & Export</h3>
            <input
              value={saveTitle}
              onChange={(e) => setSaveTitle(e.target.value)}
              className="w-full rounded-md border border-[var(--athar-border-strong)] bg-[var(--athar-bg)] px-2.5 py-1.5 text-xs"
              placeholder="Pattern title"
            />
            <div className="flex gap-2">
              <button onClick={saveProject} className="athar-btn-accent flex-1 rounded-md py-1.5 text-xs font-semibold inline-flex items-center justify-center gap-1">
                <Save className="h-3.5 w-3.5" /> Save
              </button>
              <button onClick={exportSVG} className="athar-btn-outline flex-1 rounded-md py-1.5 text-xs font-semibold inline-flex items-center justify-center gap-1">
                <Download className="h-3.5 w-3.5" /> SVG
              </button>
            </div>
            {saveMsg && <p className="text-[11px] text-[var(--athar-atlas)]">{saveMsg}</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}

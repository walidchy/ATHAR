"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import {
  AlertTriangle,
  CheckCircle2,
  Layers,
  Ruler,
  Save,
  ShieldAlert,
  RotateCcw,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

interface PartState {
  id: string;
  label: string;
  dimensions: string;
  color: string;
  targetPos: [number, number, number];
  explodedPos: [number, number, number];
  size: [number, number, number];
  snapped: boolean;
}

const INITIAL_PARTS: PartState[] = [
  { id: "tabletop", label: "Tabletop (60×40×3 cm)", dimensions: "60 × 40 × 3 cm", color: "#A97142", targetPos: [0, 1.35, 0], explodedPos: [0, 2.35, 0], size: [2.4, 0.14, 1.6], snapped: false },
  { id: "leg-1", label: "Front-Left Leg", dimensions: "4 × 4 × 44 cm", color: "#8C5A32", targetPos: [-0.95, 0.65, 0.58], explodedPos: [-1.75, 0.65, 1.15], size: [0.16, 1.3, 0.16], snapped: false },
  { id: "leg-2", label: "Front-Right Leg", dimensions: "4 × 4 × 44 cm", color: "#8C5A32", targetPos: [0.95, 0.65, 0.58], explodedPos: [1.75, 0.65, 1.15], size: [0.16, 1.3, 0.16], snapped: false },
  { id: "leg-3", label: "Back-Left Leg", dimensions: "4 × 4 × 44 cm", color: "#8C5A32", targetPos: [-0.95, 0.65, -0.58], explodedPos: [-1.75, 0.65, -1.15], size: [0.16, 1.3, 0.16], snapped: false },
  { id: "leg-4", label: "Back-Right Leg", dimensions: "4 × 4 × 44 cm", color: "#8C5A32", targetPos: [0.95, 0.65, -0.58], explodedPos: [1.75, 0.65, -1.15], size: [0.16, 1.3, 0.16], snapped: false },
  { id: "rail-front", label: "Front Stretcher Rail", dimensions: "52 × 3 × 3 cm", color: "#6E4423", targetPos: [0, 0.42, 0.58], explodedPos: [0, 0.25, 1.55], size: [1.9, 0.12, 0.12], snapped: false },
  { id: "rail-back", label: "Back Stretcher Rail", dimensions: "52 × 3 × 3 cm", color: "#6E4423", targetPos: [0, 0.42, -0.58], explodedPos: [0, 0.25, -1.55], size: [1.9, 0.12, 0.12], snapped: false },
];

function StoolScene({
  parts,
  exploded,
  selectedId,
  onSelect,
}: {
  parts: PartState[];
  exploded: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <>
      <ambientLight intensity={0.75} />
      <directionalLight position={[4, 7, 5]} intensity={1.1} />
      <directionalLight position={[-4, 3, -4]} intensity={0.35} />
      <gridHelper args={[8, 16, "#B58B50", "#D9CCB7"]} position={[0, 0, 0]} />
      {parts.map((part) => {
        const pos = exploded || !part.snapped ? part.explodedPos : part.targetPos;
        const isSel = selectedId === part.id;
        return (
          <mesh
            key={part.id}
            position={pos}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(part.id);
            }}
          >
            <boxGeometry args={part.size} />
            <meshStandardMaterial
              color={isSel ? "#27594D" : part.snapped ? part.color : "#C2B093"}
              roughness={0.72}
              metalness={0.05}
              transparent={!part.snapped && !isSel}
              opacity={part.snapped || isSel ? 1 : 0.78}
            />
          </mesh>
        );
      })}
      <OrbitControls makeDefault enableDamping dampingFactor={0.08} minDistance={2.5} maxDistance={9} />
    </>
  );
}

function hasWebGL(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(window.WebGLRenderingContext && (c.getContext("webgl") || c.getContext("experimental-webgl")));
  } catch {
    return false;
  }
}

export default function WoodworkingStudio() {
  const { user } = useAuth();
  const [parts, setParts] = useState<PartState[]>(INITIAL_PARTS);
  const [selectedId, setSelectedId] = useState<string | null>("leg-1");
  const [exploded, setExploded] = useState(false);
  const [force2D, setForce2D] = useState(false);
  const [webglReady, setWebglReady] = useState(true);
  const [surfaceArea, setSurfaceArea] = useState("");
  const [volumeCm3, setVolumeCm3] = useState("");
  const [validation, setValidation] = useState<any>(null);
  const [saveMsg, setSaveMsg] = useState("");

  useEffect(() => {
    setWebglReady(hasWebGL());
  }, []);

  const toggleSnap = (id: string) => {
    setParts((prev) => prev.map((p) => (p.id === id ? { ...p, snapped: !p.snapped } : p)));
    setSelectedId(id);
    setValidation(null);
  };

  const snapAll = () => {
    setParts((prev) => prev.map((p) => ({ ...p, snapped: true })));
    setExploded(false);
    setValidation(null);
  };

  const resetAll = () => {
    setParts(INITIAL_PARTS);
    setSurfaceArea("");
    setVolumeCm3("");
    setExploded(false);
    setValidation(null);
    setSaveMsg("");
  };

  const snappedCount = useMemo(() => parts.filter((p) => p.snapped).length, [parts]);

  const validate = async () => {
    try {
      const report = await apiFetch("/workshops/woodworking-studio/validate", {
        method: "POST",
        body: JSON.stringify({
          challenge_id: "stool-assembly",
          state_json: {
            parts: parts.map((p) => ({ id: p.id, snapped: p.snapped })),
            measurements: {
              surfaceAreaCm2: surfaceArea ? Number(surfaceArea) : null,
              volumeCm3: volumeCm3 ? Number(volumeCm3) : null,
            },
          },
        }),
      });
      setValidation(report);
    } catch (e: any) {
      setSaveMsg(`Validation error: ${e.message}`);
    }
  };

  const saveProject = async () => {
    if (!user) {
      setSaveMsg("Sign in to save your assembly to your portfolio.");
      return;
    }
    try {
      await apiFetch("/projects", {
        method: "POST",
        body: JSON.stringify({
          simulation_slug: "woodworking-studio",
          title: `Wooden Stool Assembly (${snappedCount}/7 parts)`,
          challenge_id: "stool-assembly",
          score: validation?.score ?? 0,
          state_json: {
            parts: parts.map((p) => ({ id: p.id, snapped: p.snapped })),
            measurements: { surfaceAreaCm2: surfaceArea },
          },
        }),
      });
      setSaveMsg("Saved to your ATHAR portfolio.");
    } catch (e: any) {
      setSaveMsg(`Save failed: ${e.message}`);
    }
  };

  const show3D = webglReady && !force2D;

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-[var(--athar-warning)]/40 bg-[var(--athar-warning)]/10 px-4 py-3 text-xs flex items-start gap-2.5">
        <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--athar-warning)] mt-0.5" />
        <span>
          <strong>Educational Planning & Spatial Assembly Only:</strong> This simulation does <strong>not</strong> perform structural engineering validation or certify safe operation of saws, routers, or hazardous machinery. Always train physically under qualified supervision.
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Component List */}
        <aside className="lg:col-span-3 athar-card p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--athar-ink-muted)]">
              Components ({snappedCount}/7)
            </h3>
            <button onClick={snapAll} className="text-[11px] font-semibold text-[var(--athar-atlas)] hover:underline">
              Snap all
            </button>
          </div>
          <ul className="space-y-1.5">
            {parts.map((p) => (
              <li key={p.id}>
                <button
                  onClick={() => toggleSnap(p.id)}
                  className={`w-full rounded-md border px-2.5 py-2 text-left text-xs transition-colors flex items-center justify-between gap-2 ${
                    p.snapped
                      ? "border-[var(--athar-atlas)]/50 bg-[var(--athar-atlas)]/10"
                      : selectedId === p.id
                      ? "border-[var(--athar-terracotta)] bg-[var(--athar-terracotta)]/10"
                      : "border-[var(--athar-border)] hover:bg-[var(--athar-surface-muted)]"
                  }`}
                >
                  <div>
                    <p className="font-semibold">{p.label}</p>
                    <p className="text-[10px] text-[var(--athar-ink-muted)]">{p.dimensions}</p>
                  </div>
                  <span className={`text-[10px] font-semibold ${p.snapped ? "text-[var(--athar-success)]" : "text-[var(--athar-ink-muted)]"}`}>
                    {p.snapped ? "Snapped" : "Place"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-[var(--athar-ink-muted)]">
            Tip: Click parts in the list or directly inside the 3D scene to snap them into alignment. Brace legs and stretcher rails first!
          </p>
        </aside>

        {/* Center 3D Viewport / 2D Fallback */}
        <section className="lg:col-span-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <button
                onClick={() => setExploded(!exploded)}
                className="athar-btn-outline rounded-md px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Layers className="h-3.5 w-3.5" /> {exploded ? "Assembled View" : "Exploded View"}
              </button>
              <button
                onClick={() => setForce2D(!force2D)}
                className="athar-btn-outline rounded-md px-3 py-1.5 text-xs font-medium"
              >
                {show3D ? "Switch to 2D Schematic" : "Switch to 3D View"}
              </button>
              <button onClick={resetAll} className="athar-btn-outline rounded-md px-2.5 py-1.5 text-xs inline-flex items-center gap-1">
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
            </div>
          </div>

          <div className="athar-card overflow-hidden h-[420px] relative bg-[#EFE6D6] dark:bg-[#1D1813]">
            {show3D ? (
              <Suspense fallback={<div className="flex h-full items-center justify-center text-xs text-[var(--athar-ink-muted)]">Loading lightweight 3D studio...</div>}>
                <Canvas camera={{ position: [3.8, 2.7, 3.8], fov: 44 }}>
                  <StoolScene parts={parts} exploded={exploded} selectedId={selectedId} onSelect={toggleSnap} />
                </Canvas>
              </Suspense>
            ) : (
              <div className="flex h-full flex-col items-center justify-center p-6">
                <svg viewBox="0 0 360 240" className="w-full max-w-md h-auto" role="img" aria-label="2D schematic fallback view of stool assembly">
                  <rect x="60" y="45" width="240" height="18" fill={parts[0].snapped ? "#A97142" : "#C2B093"} stroke="#201B15" strokeWidth="1.5" />
                  <text x="180" y="36" textAnchor="middle" fontSize="11" fill="#26231F">Tabletop: 60 cm × 40 cm × 3 cm</text>
                  {/* Legs */}
                  <rect x="85" y={parts[1].snapped ? 63 : 82} width="16" height="120" fill={parts[1].snapped ? "#8C5A32" : "#C2B093"} stroke="#201B15" />
                  <rect x="259" y={parts[2].snapped ? 63 : 82} width="16" height="120" fill={parts[2].snapped ? "#8C5A32" : "#C2B093"} stroke="#201B15" />
                  {/* Stretcher rails */}
                  <rect x="101" y={parts[5].snapped ? 135 : 155} width="158" height="12" fill={parts[5].snapped ? "#6E4423" : "#C2B093"} stroke="#201B15" />
                  <text x="180" y="210" textAnchor="middle" fontSize="10" fill="#5C5347">2D Fallback Schematic — {snappedCount}/7 components aligned</text>
                </svg>
              </div>
            )}
          </div>
        </section>

        {/* Right Measurement Exercise & Deterministic Validation */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="athar-card p-4 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Ruler className="h-4 w-4 text-[var(--athar-terracotta)]" /> Measurement Check
            </h3>
            <p className="text-xs text-[var(--athar-ink-muted)] leading-relaxed">
              The stool tabletop measures <strong>60 cm</strong> long × <strong>40 cm</strong> wide × <strong>3 cm</strong> thick.
            </p>
            <div className="space-y-2 text-xs">
              <label className="block space-y-1">
                <span className="font-medium">Surface area (cm²) *</span>
                <input
                  type="number"
                  value={surfaceArea}
                  onChange={(e) => setSurfaceArea(e.target.value)}
                  placeholder="e.g. 2400"
                  className="w-full rounded-md border border-[var(--athar-border-strong)] bg-[var(--athar-bg)] px-2.5 py-1.5 text-xs"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium">Volume (cm³, optional practice)</span>
                <input
                  type="number"
                  value={volumeCm3}
                  onChange={(e) => setVolumeCm3(e.target.value)}
                  placeholder="length × width × thickness"
                  className="w-full rounded-md border border-[var(--athar-border-strong)] bg-[var(--athar-bg)] px-2.5 py-1.5 text-xs"
                />
              </label>
            </div>

            <button onClick={validate} className="athar-btn-primary w-full rounded-md py-2 text-xs font-semibold">
              Validate Assembly & Math
            </button>

            <button onClick={saveProject} className="athar-btn-accent w-full rounded-md py-2 text-xs font-semibold inline-flex items-center justify-center gap-1">
              <Save className="h-3.5 w-3.5" /> Save to Portfolio
            </button>

            {saveMsg && <p className="text-[11px] text-[var(--athar-atlas)]">{saveMsg}</p>}

            {validation && (
              <div className="space-y-2.5 border-t border-[var(--athar-border)] pt-3">
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold ${validation.passed ? "text-[var(--athar-success)]" : "text-[var(--athar-warning)]"}`}>
                    {validation.passed ? "Exercise Passed" : "Keep Adjusting"}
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
        </aside>
      </div>
    </div>
  );
}

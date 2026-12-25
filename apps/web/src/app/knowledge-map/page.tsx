"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Network } from "lucide-react";
import { apiFetch } from "@/lib/api";

const TYPE_COLORS: Record<string, string> = {
  craft: "#201B15",
  skill: "#27594D",
  concept: "#1E4B7A",
  tool: "#B58B50",
  material: "#A65C39",
  workshop: "#4C7A68",
  safety: "#9B2C2C",
  source: "#5C5347",
};

export default function KnowledgeMapPage() {
  const [crafts, setCrafts] = useState<any[]>([]);
  const [slug, setSlug] = useState("moroccan-zellige");
  const [graph, setGraph] = useState<{ nodes: any[]; edges: any[]; craft?: any } | null>(null);
  const [selected, setSelected] = useState<any>(null);

  useEffect(() => {
    apiFetch<any[]>("/crafts").then(setCrafts).catch(() => {});
  }, []);

  useEffect(() => {
    apiFetch(`/crafts/${slug}/knowledge-graph`)
      .then((g) => {
        setGraph(g);
        setSelected(g.nodes?.[0] ?? null);
      })
      .catch(() => setGraph(null));
  }, [slug]);

  const layout = useMemo(() => {
    if (!graph) return { pos: {} as Record<string, { x: number; y: number }> };
    const pos: Record<string, { x: number; y: number }> = {};
    const cx = 360;
    const cy = 220;
    const n = graph.nodes.length;
    graph.nodes.forEach((node, idx) => {
      if (node.type === "craft") {
        pos[node.id] = { x: cx, y: cy };
      } else {
        const ang = (idx / Math.max(n - 1, 1)) * Math.PI * 2 - Math.PI / 2;
        const r = node.type === "skill" ? 135 : 195;
        pos[node.id] = { x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * (r * 0.78) };
      }
    });
    return { pos };
  }, [graph]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--athar-gold)]">
            ATHAR Knowledge Engine
          </p>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Network className="h-6 w-6 text-[var(--athar-atlas)]" /> Interactive Knowledge Graph
          </h1>
          <p className="text-sm text-[var(--athar-ink-muted)]">
            Rendered directly from real relational entities and relationships in the ATHAR database.
          </p>
        </div>

        <div className="flex gap-2">
          {crafts.map((c) => (
            <button
              key={c.slug}
              onClick={() => setSlug(c.slug)}
              className={`rounded-md px-3.5 py-2 text-xs font-semibold border ${
                slug === c.slug
                  ? "bg-[var(--athar-atlas)] text-white border-[var(--athar-atlas)]"
                  : "border-[var(--athar-border)] hover:bg-[var(--athar-surface-muted)]"
              }`}
            >
              {c.name_en}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8 athar-card p-3 overflow-x-auto">
          {graph && (
            <svg viewBox="0 0 720 440" className="w-full min-w-[540px] h-auto" role="img" aria-label="Interactive knowledge graph">
              {graph.edges.map((e) => {
                const a = layout.pos[e.source];
                const b = layout.pos[e.target];
                if (!a || !b) return null;
                const mx = (a.x + b.x) / 2;
                const my = (a.y + b.y) / 2;
                return (
                  <g key={e.id}>
                    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#B58B50" strokeOpacity="0.65" strokeWidth="1.6" />
                    <text x={mx} y={my - 4} textAnchor="middle" fontSize="8" fill="#5C5347" fontWeight="600">
                      {e.relation}
                    </text>
                  </g>
                );
              })}
              {graph.nodes.map((node) => {
                const p = layout.pos[node.id];
                if (!p) return null;
                const isSel = selected?.id === node.id;
                const fill = TYPE_COLORS[node.type] || "#27594D";
                return (
                  <g key={node.id} onClick={() => setSelected(node)} style={{ cursor: "pointer" }}>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={node.type === "craft" ? 30 : 20}
                      fill={fill}
                      stroke={isSel ? "#E8CBA1" : "#F5EFE4"}
                      strokeWidth={isSel ? 3.5 : 1.5}
                    />
                    <text x={p.x} y={p.y + (node.type === "craft" ? 44 : 33)} textAnchor="middle" fontSize="10" fontWeight="600" fill="currentColor">
                      {node.label.length > 24 ? `${node.label.slice(0, 22)}…` : node.label}
                    </text>
                    <text x={p.x} y={p.y + 3} textAnchor="middle" fontSize="7.5" fill="#F5EFE4" fontWeight="700">
                      {node.type.toUpperCase()}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>

        <aside className="lg:col-span-4 space-y-4">
          <div className="athar-card p-5 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--athar-ink-muted)]">Selected Entity</h2>
            {selected ? (
              <>
                <span className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase text-white" style={{ backgroundColor: TYPE_COLORS[selected.type] || "#27594D" }}>
                  {selected.type}
                </span>
                <h3 className="text-lg font-bold">{selected.label}</h3>
                <p className="text-xs leading-relaxed text-[var(--athar-ink-muted)]">
                  {selected.description || "Structured knowledge entity extracted and linked inside ATHAR."}
                </p>
              </>
            ) : (
              <p className="text-xs text-[var(--athar-ink-muted)]">Click any node in the graph to inspect relationships.</p>
            )}
          </div>
          <div className="athar-card p-5 space-y-2 text-xs">
            <h3 className="font-semibold">Graph Legend</h3>
            <div className="flex flex-wrap gap-2">
              {Object.entries(TYPE_COLORS).map(([t, col]) => (
                <span key={t} className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: col }} />
                  <span className="capitalize">{t}</span>
                </span>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

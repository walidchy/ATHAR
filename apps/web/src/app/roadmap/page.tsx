import React from "react";

export default function RoadmapPage() {
  const levels = [
    { level: "Level 1 — Implemented", title: "ATHAR Intelligence", desc: "Source rights registry, ingestion pipeline, structured extraction, Knowledge Graph, grounded AI Tutor with citations, course review workflow." },
    { level: "Level 2 — Implemented", title: "ATHAR Virtual Workshop", desc: "Interactive 2D Zellige Studio with geometric validation & export, plus lightweight 3D Woodworking Studio with 2D fallback." },
    { level: "Level 3 — Future", title: "Practical Intelligence", desc: "Computer vision coaching with hand/object landmark tracking and expert-reviewed physical assessments." },
    { level: "Level 4 — Future", title: "Artisan Ecosystem", desc: "Artisan recording studio, verified expert profiles, mentorship, apprenticeships, and revenue sharing." },
    { level: "Level 5 — Long-Term", title: "Global Knowledge Network", desc: "Multilingual regional skill archives (Darija, Tamazight, Hassaniya) and institutional vocational APIs." },
  ];
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 space-y-8">
      <h1 className="text-4xl font-bold">Product Roadmap</h1>
      <div className="space-y-4">
        {levels.map((l) => (
          <div key={l.title} className="athar-card p-6 space-y-1.5">
            <span className="text-xs font-semibold text-[var(--athar-atlas)]">{l.level}</span>
            <h2 className="text-xl font-bold">{l.title}</h2>
            <p className="text-sm text-[var(--athar-ink-muted)]">{l.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

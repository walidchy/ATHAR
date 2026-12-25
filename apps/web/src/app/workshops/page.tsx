"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Box, Grid3X3, ShieldAlert } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function WorkshopsPage() {
  const [workshops, setWorkshops] = useState<any[]>([]);

  useEffect(() => {
    apiFetch<any[]>("/workshops")
      .then(setWorkshops)
      .catch(() => setWorkshops([]));
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--athar-terracotta)]">
          ATHAR Virtual Workshop
        </p>
        <h1 className="text-4xl font-bold">Interactive Practice Studios</h1>
        <p className="text-sm text-[var(--athar-ink-muted)] leading-relaxed">
          Deterministic simulation engines separate from rendering and AI. Practice geometry, radial symmetry,
          spatial alignment, and measurement math with transparent scoring and honest real-world safety notices.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {workshops.map((ws) => (
          <div key={ws.id} className="athar-card p-7 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--athar-surface-muted)] text-[var(--athar-atlas)]">
                {ws.workshop_type === "zellige_2d" ? <Grid3X3 className="h-5 w-5" /> : <Box className="h-5 w-5" />}
              </div>
              <h2 className="text-2xl font-bold">{ws.title}</h2>
              <p className="text-sm text-[var(--athar-ink-muted)] leading-relaxed">{ws.description}</p>
              <div className="rounded-md bg-[var(--athar-warning)]/10 p-3 text-[11px] flex gap-2 text-[var(--athar-ink-muted)]">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[var(--athar-warning)] mt-0.5" />
                <span>{ws.limitation_notice}</span>
              </div>
            </div>
            <Link
              href={`/workshops/${ws.slug}`}
              className="athar-btn-primary inline-flex w-fit items-center gap-2 rounded-md px-5 py-2.5 text-sm font-semibold"
            >
              Enter Studio <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}

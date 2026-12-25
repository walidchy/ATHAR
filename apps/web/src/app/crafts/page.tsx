"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Hammer, ShieldAlert } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

export default function CraftsPage() {
  const { locale } = useI18n();
  const [crafts, setCrafts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<any[]>("/crafts?include_unpublished=true")
      .then(setCrafts)
      .catch(() => setCrafts([]))
      .finally(() => setLoading(false));
  }, []);

  const name = (c: any) => (locale === "ar" ? c.name_ar : locale === "fr" ? c.name_fr : c.name_en);
  const summary = (c: any) => (locale === "ar" ? c.summary_ar : locale === "fr" ? c.summary_fr : c.summary_en);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--athar-terracotta)]">
          Extensible Craft Catalog
        </p>
        <h1 className="text-4xl font-bold tracking-tight">Crafts & Vocational Domains</h1>
        <p className="text-sm leading-relaxed text-[var(--athar-ink-muted)]">
          Flagship domains launch with reviewed courses, knowledge graphs, and interactive virtual workshops.
          Future crafts are configured through the same schema without hardcoding.
        </p>
      </div>

      {loading ? (
        <div className="grid gap-6 md:grid-cols-2">
          {[1, 2].map((i) => (
            <div key={i} className="athar-card h-56 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {crafts.map((c) => (
            <div key={c.id} className="athar-card p-6 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: c.accent_color }} />
                    <span className="text-xs font-medium text-[var(--athar-ink-muted)]">{c.origin_region}</span>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      c.is_published
                        ? "bg-[var(--athar-atlas)]/15 text-[var(--athar-atlas)]"
                        : "bg-[var(--athar-surface-muted)] text-[var(--athar-ink-muted)]"
                    }`}
                  >
                    {c.is_published ? "Available" : "Planned Domain"}
                  </span>
                </div>
                <h2 className="text-2xl font-bold">{name(c)}</h2>
                <p className="text-sm text-[var(--athar-ink-muted)] leading-relaxed">{summary(c)}</p>
                {c.safety_level === "high_supervision_required" && (
                  <p className="inline-flex items-center gap-1.5 text-xs text-[var(--athar-warning)]">
                    <ShieldAlert className="h-3.5 w-3.5" /> Physical supervision required for real-world tools
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2.5">
                {c.is_published && (
                  <Link
                    href={`/crafts/${c.slug}`}
                    className="athar-btn-primary inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold"
                  >
                    Open Craft <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
                {c.workshop_slug && c.is_published && (
                  <Link
                    href={`/workshops/${c.workshop_slug}`}
                    className="athar-btn-outline inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold"
                  >
                    <Hammer className="h-3.5 w-3.5" /> Virtual Workshop
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

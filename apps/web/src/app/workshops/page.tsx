"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Box, Grid3X3, ShieldAlert } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

interface WorkshopCatalogItem {
  id: string;
  workshop_type: string;
  title: string;
  description: string;
  limitation_notice: string;
  slug: string;
}

export default function WorkshopsPage() {
  const { t } = useI18n();
  const [workshops, setWorkshops] = useState<WorkshopCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    apiFetch<WorkshopCatalogItem[]>("/workshops")
      .then(setWorkshops)
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--athar-terracotta)]">
          {t("workshops_label")}
        </p>
        <h1 className="text-4xl font-bold">{t("workshops_title")}</h1>
        <p className="text-sm text-[var(--athar-ink-muted)] leading-relaxed">
          {t("workshops_description")}
        </p>
      </div>

      {loading ? (
        <div role="status" aria-label={t("workshops_loading")} className="grid gap-6 md:grid-cols-2">
          {[1, 2].map((i) => <div key={i} className="athar-card h-64 animate-pulse" />)}
        </div>
      ) : loadError ? (
        <div role="alert" className="athar-card p-10 text-center text-sm text-[var(--athar-danger)]">
          {t("workshops_load_error")}
        </div>
      ) : workshops.length === 0 ? (
        <div className="athar-card p-10 text-center text-sm text-[var(--athar-ink-muted)]">
          {t("workshops_empty")}
        </div>
      ) : (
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
              {t("workshops_enter")} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          ))}
        </div>
      )}
    </div>
  );
}

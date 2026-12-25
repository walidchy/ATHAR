"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, Clock, Hammer } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

interface CourseCatalogItem {
  id: string;
  slug: string;
  craft_name: string;
  accent_color: string;
  estimated_minutes: number;
  title: string;
  title_ar?: string | null;
  description: string;
  workshop_slug?: string | null;
}

export default function CoursesPage() {
  const { t } = useI18n();
  const [courses, setCourses] = useState<CourseCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    apiFetch<CourseCatalogItem[]>("/courses")
      .then(setCourses)
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-2 max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--athar-atlas)]">
          {t("courses_curriculum")}
        </p>
        <h1 className="text-4xl font-bold">{t("courses_title")}</h1>
        <p className="text-sm text-[var(--athar-ink-muted)]">
          {t("courses_description")}
        </p>
      </div>

      {loading ? (
        <div role="status" aria-label={t("courses_loading")} className="grid gap-6 md:grid-cols-2">
          {[1, 2].map((i) => <div key={i} className="athar-card h-52 animate-pulse" />)}
        </div>
      ) : loadError ? (
        <div role="alert" className="athar-card p-10 text-center text-sm text-[var(--athar-danger)]">
          {t("courses_load_error")}
        </div>
      ) : courses.length === 0 ? (
        <div className="athar-card p-10 text-center text-sm text-[var(--athar-ink-muted)]">
          {t("courses_empty")}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {courses.map((c) => (
            <article key={c.id} className="athar-card p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-[var(--athar-ink-muted)]">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: c.accent_color }} />
                    {c.craft_name}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> {c.estimated_minutes} {t("courses_minutes")}
                  </span>
                </div>
                <h2 className="text-xl font-bold">{c.title}</h2>
                {c.title_ar && <p className="text-sm text-[var(--athar-terracotta)]" lang="ar">{c.title_ar}</p>}
                <p className="text-sm text-[var(--athar-ink-muted)] leading-relaxed">{c.description}</p>
              </div>
              <div className="flex flex-wrap gap-2.5 pt-2">
                <Link
                  href={`/courses/${c.slug}`}
                  className="athar-btn-primary inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold"
                >
                  <BookOpen className="h-3.5 w-3.5" /> {t("courses_start")}
                </Link>
                {c.workshop_slug && (
                  <Link
                    href={`/workshops/${c.workshop_slug}`}
                    className="athar-btn-outline inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold"
                  >
                    <Hammer className="h-3.5 w-3.5" /> {t("courses_workshop")}
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

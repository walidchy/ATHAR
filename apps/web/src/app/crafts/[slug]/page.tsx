"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { BookOpen, Hammer, Network, ShieldAlert, Wrench } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

interface Craft {
  id: string;
  slug: string;
  category: string;
  name_en: string;
  name_fr: string;
  name_ar: string;
  summary_en: string;
  summary_fr: string;
  summary_ar: string;
  origin_region: string;
  accent_color: string;
  safety_level: string;
  safety_notice: string;
  tools: string[];
  materials: string[];
  workshop_slug: string | null;
  is_published: boolean;
  is_flagship: boolean;
}

interface CraftCourse {
  id: string;
  slug: string;
  title: string;
  title_ar: string | null;
  description: string;
  difficulty: string;
  estimated_minutes: number;
  workshop_slug: string | null;
  is_fixture: boolean;
}

interface CraftSkill {
  id: string;
  slug: string;
  name: string;
  name_ar: string;
  description: string;
  difficulty: string;
}

interface CraftDetail {
  craft: Craft;
  courses: CraftCourse[];
  skills: CraftSkill[];
}

export default function CraftDetailPage() {
  const params = useParams<{ slug: string }>();
  const { locale, t } = useI18n();
  const [data, setData] = useState<CraftDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!params.slug) return;
    let active = true;
    setLoading(true);
    setData(null);
    setError("");
    apiFetch<CraftDetail>(`/crafts/${params.slug}`)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.slug]);

  if (loading) {
    return <div className="mx-auto max-w-6xl px-4 py-16 text-sm text-[var(--athar-ink-muted)]">{t("craft_detail_loading")}</div>;
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center space-y-3">
        <h1 className="text-2xl font-bold">{t("craft_detail_not_found")}</h1>
        <p role="alert" className="text-sm text-[var(--athar-ink-muted)]">{error || t("craft_detail_load_error")}</p>
        <Link href="/crafts" className="athar-btn-primary inline-block rounded-md px-4 py-2 text-sm">
          {t("craft_detail_back")}
        </Link>
      </div>
    );
  }

  const { craft, courses, skills } = data;
  const craftName = locale === "ar" ? craft.name_ar : locale === "fr" ? craft.name_fr : craft.name_en;
  const craftSummary = locale === "ar" ? craft.summary_ar : locale === "fr" ? craft.summary_fr : craft.summary_en;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--athar-ink-muted)]">
          <Link href="/crafts" className="hover:underline">{t("craft_detail_back")}</Link>
          <span>/</span>
          <span>{craftName}</span>
        </div>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-4xl font-bold">{craftName}</h1>
            <p className="text-xl text-[var(--athar-terracotta)]" lang="ar">{craft.name_ar}</p>
            <p className="max-w-2xl text-sm text-[var(--athar-ink-muted)] leading-relaxed">{craftSummary || craft.summary_en}</p>
          </div>
          <div className="flex gap-2.5">
            {craft.workshop_slug && (
              <Link
                href={`/workshops/${craft.workshop_slug}`}
                className="athar-btn-accent inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold"
              >
                <Hammer className="h-4 w-4" /> {t("craft_detail_enter_workshop")}
              </Link>
            )}
            <Link
              href={`/knowledge-map?craft=${craft.slug}`}
              className="athar-btn-outline inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold"
            >
              <Network className="h-4 w-4" /> {t("craft_detail_knowledge_graph")}
            </Link>
          </div>
        </div>
      </div>

      {craft.safety_notice && (
        <div className="rounded-lg border border-[var(--athar-warning)]/40 bg-[var(--athar-warning)]/10 p-4 flex gap-3 text-xs leading-relaxed">
          <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--athar-warning)] mt-0.5" />
          <div>
            <strong className="text-[var(--athar-ink)]">{t("craft_detail_safety")} </strong>
            <span className="text-[var(--athar-ink-muted)]">{craft.safety_notice}</span>
          </div>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="athar-card p-6 space-y-3">
          <h2 className="font-semibold flex items-center gap-2 text-sm">
            <Wrench className="h-4 w-4 text-[var(--athar-atlas)]" /> {t("craft_detail_tools")}
          </h2>
          <ul className="flex flex-wrap gap-2">
            {craft.tools.map((tool) => (
              <li key={tool} className="rounded-md bg-[var(--athar-surface-muted)] px-2.5 py-1 text-xs">{tool}</li>
            ))}
          </ul>
        </div>
        <div className="athar-card p-6 space-y-3">
          <h2 className="font-semibold text-sm">{t("craft_detail_materials")}</h2>
          <ul className="flex flex-wrap gap-2">
            {craft.materials.map((m) => (
              <li key={m} className="rounded-md bg-[var(--athar-surface-muted)] px-2.5 py-1 text-xs">{m}</li>
            ))}
          </ul>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold">{t("craft_detail_courses")}</h2>
        {courses.length === 0 ? (
          <p className="text-sm text-[var(--athar-ink-muted)]">{t("craft_detail_empty_courses")}</p>
        ) : <div className="grid gap-5 md:grid-cols-2">
          {courses.map((c) => (
            <div key={c.id} className="athar-card p-6 space-y-3">
              <div className="flex items-center justify-between text-xs text-[var(--athar-ink-muted)]">
                <span className="uppercase font-medium">{c.difficulty}</span>
                <span>{c.estimated_minutes} {t("courses_minutes")}</span>
              </div>
              <h3 className="text-xl font-bold">{locale === "ar" ? c.title_ar || c.title : c.title}</h3>
              <p className="text-xs text-[var(--athar-ink-muted)] leading-relaxed">{c.description}</p>
              {c.is_fixture && (
                <p className="text-[11px] text-[var(--athar-gold)]">
                  {t("craft_detail_fixture")}
                </p>
              )}
              <Link
                href={`/courses/${c.slug}`}
                className="athar-btn-primary inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold"
              >
                <BookOpen className="h-3.5 w-3.5" /> {t("craft_detail_view_course")}
              </Link>
            </div>
          ))}
        </div>}
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold">{t("craft_detail_skills")}</h2>
        {skills.length === 0 ? (
          <p className="text-sm text-[var(--athar-ink-muted)]">{t("craft_detail_empty_skills")}</p>
        ) : <div className="grid gap-4 md:grid-cols-3">
          {skills.map((s) => (
            <div key={s.id} className="athar-card p-5 space-y-2">
              <span className="text-[11px] uppercase tracking-wider text-[var(--athar-atlas)] font-semibold">
                {s.difficulty}
              </span>
              <h3 className="font-semibold text-sm">{locale === "ar" ? s.name_ar || s.name : s.name}</h3>
              <p className="text-xs text-[var(--athar-ink-muted)]" lang="ar">{s.name_ar}</p>
              <p className="text-xs text-[var(--athar-ink-muted)] leading-relaxed">{s.description}</p>
            </div>
          ))}
        </div>}
      </section>
    </div>
  );
}

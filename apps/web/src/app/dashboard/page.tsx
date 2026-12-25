"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Award, BookOpen, Hammer, MessageSquare, Sparkles } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

interface DashboardCourse {
  course_id: string;
  slug: string;
  title: string;
  progress_percent: number;
}

type DashboardRecommendation =
  | { type: "course"; slug: string; title: string; reason: string }
  | { type: "continue"; slug: string; title: string; reason: string; progress_percent: number };

interface DashboardData {
  active_courses: DashboardCourse[];
  recommendations: DashboardRecommendation[];
  projects: { id: string; title: string; simulation_slug: string; score: number }[];
  skills: { skill_id: string; name: string; mastery_score: number }[];
  achievements: { code: string; title: string; disclaimer: string }[];
}

type DashboardLoadState =
  | { userId: string; status: "success"; data: DashboardData }
  | { userId: string; status: "error" };

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const { locale, t } = useI18n();
  const [dashboardState, setDashboardState] = useState<DashboardLoadState | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    apiFetch<DashboardData>("/learning/dashboard")
      .then((data) => {
        if (active) setDashboardState({ userId: user.id, status: "success", data });
      })
      .catch(() => {
        if (active) setDashboardState({ userId: user.id, status: "error" });
      });
    return () => {
      active = false;
    };
  }, [user]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-sm text-[var(--athar-ink-muted)]">
        {t("dashboard_loading_session")}
      </div>
    );
  }
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold">{t("dashboard_signin_title")}</h1>
        <p className="text-sm text-[var(--athar-ink-muted)]">{t("dashboard_signin_description")}</p>
        <Link href="/login" className="athar-btn-primary inline-block rounded-md px-5 py-2.5 text-sm font-semibold">
          {t("auth_sign_in")}
        </Link>
      </div>
    );
  }

  const currentState = dashboardState?.userId === user.id ? dashboardState : null;
  const data = currentState?.status === "success" ? currentState.data : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--athar-atlas)]">
            {t("dashboard_workspace")}
          </p>
          <h1 className="text-3xl font-bold mt-1">{t("dashboard_welcome")} {user.full_name}</h1>
        </div>
        <div className="flex gap-2">
          <Link href="/tutor" className="athar-btn-outline inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold">
            <MessageSquare className="h-3.5 w-3.5" /> {t("nav_tutor")}
          </Link>
          <Link href="/workshops" className="athar-btn-primary inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold">
            <Hammer className="h-3.5 w-3.5" /> {t("nav_workshops")}
          </Link>
        </div>
      </div>

      {currentState?.status === "error" ? (
        <div role="alert" className="athar-card p-10 text-center text-sm text-[var(--athar-danger)]">
          {t("dashboard_load_error")}
        </div>
      ) : !data ? (
        <div role="status" aria-label={t("dashboard_loading")} className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => <div key={i} className="athar-card h-36 animate-pulse" />)}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-6">
            <section className="athar-card p-6 space-y-4">
              <h2 className="font-bold flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-[var(--athar-atlas)]" /> {t("dashboard_active_courses")}
              </h2>
              {data.active_courses.length === 0 ? (
                <p className="text-sm text-[var(--athar-ink-muted)]">
                  {t("dashboard_no_enrollments")}{" "}
                  <Link href="/courses" className="text-[var(--athar-atlas)] underline">
                    {t("dashboard_courses_link")}
                  </Link>.
                </p>
              ) : (
                <div className="space-y-3">
                  {data.active_courses.map((c) => (
                    <div key={c.course_id} className="rounded-lg border border-[var(--athar-border)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 flex-1">
                        <Link href={`/courses/${c.slug}`} className="font-semibold text-sm hover:text-[var(--athar-atlas)]">{c.title}</Link>
                        <div className="h-1.5 w-full max-w-xs rounded-full bg-[var(--athar-surface-muted)] overflow-hidden">
                          <div className="h-full bg-[var(--athar-atlas)]" style={{ width: `${c.progress_percent}%` }} />
                        </div>
                        <span className="text-[11px] text-[var(--athar-ink-muted)]">
                          {c.progress_percent}% {t("dashboard_progress_complete")}
                        </span>
                      </div>
                      <Link href={`/courses/${c.slug}`} className="athar-btn-outline rounded-md px-3 py-1.5 text-xs font-semibold text-center">
                        {t("dashboard_continue")}
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="athar-card p-6 space-y-4">
              <h2 className="font-bold flex items-center gap-2">
                <Hammer className="h-4 w-4 text-[var(--athar-terracotta)]" /> {t("dashboard_saved_workshops")}
              </h2>
              {data.projects.length === 0 ? (
                <p className="text-sm text-[var(--athar-ink-muted)]">{t("dashboard_no_saved_workshops")}</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {data.projects.map((p) => (
                    <div key={p.id} className="rounded-md border border-[var(--athar-border)] p-3.5 text-xs space-y-1">
                      <p className="font-semibold">{p.title}</p>
                      <p className="text-[var(--athar-ink-muted)]">
                        {p.simulation_slug} • {t("dashboard_score")}: {p.score}%
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className="lg:col-span-4 space-y-6">
            <section className="athar-card p-6 space-y-3">
              <h2 className="font-bold text-sm flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--athar-gold)]" /> {t("dashboard_recommended")}
              </h2>
              {data.recommendations.length === 0 ? (
                <p className="text-xs text-[var(--athar-ink-muted)]">{t("dashboard_no_recommendations")}</p>
              ) : data.recommendations.map((r) => {
                const reason = r.type === "continue"
                  ? t("dashboard_recommendation_continue").replace(
                      "{percent}",
                      new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(r.progress_percent),
                    )
                  : t("dashboard_recommendation_course");
                return (
                  <Link key={r.slug} href={`/courses/${r.slug}`} className="block rounded-md bg-[var(--athar-surface-muted)] p-3 hover:opacity-90 space-y-1">
                    <p className="text-xs font-semibold">{r.title}</p>
                    <p className="text-[11px] text-[var(--athar-ink-muted)]">{reason}</p>
                  </Link>
                );
              })}
            </section>

            <section className="athar-card p-6 space-y-3">
              <h2 className="font-bold text-sm">{t("dashboard_skills")}</h2>
              {data.skills.length === 0 ? (
                <p className="text-xs text-[var(--athar-ink-muted)]">{t("dashboard_no_skills")}</p>
              ) : (
                <ul className="space-y-2.5 text-xs">
                  {data.skills.map((s) => (
                    <li key={s.skill_id} className="space-y-1">
                      <div className="flex justify-between">
                        <span className="font-medium">{s.name}</span>
                        <span className="font-mono text-[var(--athar-atlas)]">{s.mastery_score}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--athar-surface-muted)] overflow-hidden">
                        <div className="h-full bg-[var(--athar-terracotta)]" style={{ width: `${s.mastery_score}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="athar-card p-6 space-y-2.5">
              <h2 className="font-bold text-sm flex items-center gap-1.5">
                <Award className="h-4 w-4 text-[var(--athar-gold)]" /> {t("dashboard_milestones")}
              </h2>
              {data.achievements.length === 0 ? (
                <p className="text-xs text-[var(--athar-ink-muted)]">{t("dashboard_no_milestones")}</p>
              ) : (
                data.achievements.map((a) => (
                  <div key={a.code} className="rounded-md bg-[var(--athar-surface-muted)] p-2.5 text-xs space-y-0.5">
                    <p className="font-semibold">{a.title}</p>
                    <p className="text-[10px] text-[var(--athar-ink-muted)]">{a.disclaimer}</p>
                  </div>
                ))
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

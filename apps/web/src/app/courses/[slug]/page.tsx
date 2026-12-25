"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CheckCircle2, Clock, Hammer, ShieldAlert, PlayCircle, Award } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

interface CourseLesson {
  id: string;
  title: string;
  summary: string;
  completed: boolean;
}

interface CourseModule {
  id: string;
  title: string;
  description: string;
  lessons: CourseLesson[];
}

interface CourseDetail {
  id: string;
  slug: string;
  craft_name: string;
  difficulty: string;
  estimated_minutes: number;
  version: number;
  is_fixture: boolean;
  title: string;
  title_ar: string | null;
  description: string;
  enrolled: boolean;
  progress_percent: number;
  workshop_slug: string | null;
  safety_notice: string | null;
  learning_objectives: string[];
  glossary: { term: string; definition: string }[];
  modules: CourseModule[];
  quizzes: { id: string; title: string; description: string }[];
}

function messageFromError(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

export default function CourseDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { locale, t } = useI18n();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [enrolling, setEnrolling] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    if (!params.slug) return;
    let active = true;
    setLoading(true);
    setCourse(null);
    setLoadError("");
    apiFetch<CourseDetail>(`/courses/${params.slug}`)
      .then((data) => {
        if (active) setCourse(data);
      }).catch((error: unknown) => {
        if (active) {
          setLoadError(error instanceof Error ? error.message : "");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.slug]);

  const handleEnrollOrStart = async () => {
    if (!course) return;
    const firstLesson = course.modules[0]?.lessons[0];
    if (!user) {
      router.push("/login");
      return;
    }
    setActionError("");
    setEnrolling(true);
    try {
      await apiFetch(`/learning/enroll/${course.id}`, { method: "POST" });
      setCourse({ ...course, enrolled: true });
      if (firstLesson) {
        router.push(`/learn/${course.slug}/${firstLesson.id}`);
      } else {
        setActionError(t("course_detail_no_lessons"));
      }
    } catch (error: unknown) {
      setActionError(messageFromError(error, t("course_detail_enroll_error")));
    } finally {
      setEnrolling(false);
    }
  };

  if (loading) {
    return <div className="mx-auto max-w-4xl px-4 py-16 text-sm text-[var(--athar-ink-muted)]">{t("course_detail_loading")}</div>;
  }
  if (loadError || !course) {
    return (
      <div role="alert" className="mx-auto max-w-4xl px-4 py-16 text-sm text-[var(--athar-danger)]">
        {loadError || t("course_detail_load_error")}
      </div>
    );
  }

  const progress = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(course.progress_percent);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="athar-card p-8 space-y-5">
        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--athar-ink-muted)]">
          <span className="rounded-full bg-[var(--athar-atlas)]/15 px-2.5 py-0.5 font-medium text-[var(--athar-atlas)]">
            {course.craft_name}
          </span>
          <span className="uppercase">{course.difficulty}</span>
          <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {course.estimated_minutes} {t("courses_minutes")}</span>
          <span>v{course.version}</span>
          {course.is_fixture && <span className="text-[var(--athar-gold)]">{t("course_detail_fixture")}</span>}
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold">{course.title}</h1>
        {course.title_ar && <p className="text-lg text-[var(--athar-terracotta)]" lang="ar">{course.title_ar}</p>}
        <p className="text-sm leading-relaxed text-[var(--athar-ink-muted)]">{course.description}</p>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            onClick={handleEnrollOrStart}
            disabled={enrolling}
            className="athar-btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold"
          >
            <PlayCircle className="h-4 w-4" />
            {enrolling
              ? t("course_detail_enrolling")
              : course.enrolled
                ? t("course_detail_continue").replace("{percent}", progress)
                : t("course_detail_enroll")}
          </button>
          {course.workshop_slug && (
            <Link
              href={`/workshops/${course.workshop_slug}`}
              className="athar-btn-outline inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold"
            >
              <Hammer className="h-4 w-4" /> {t("course_detail_workshop")}
            </Link>
          )}
        </div>
        {actionError && (
          <p role="alert" className="text-xs text-[var(--athar-danger)]">
            {actionError}
          </p>
        )}
      </div>

      {course.safety_notice && (
        <div className="rounded-lg border border-[var(--athar-warning)]/40 bg-[var(--athar-warning)]/10 p-4 flex gap-3 text-xs leading-relaxed">
          <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--athar-warning)] mt-0.5" />
          <span><strong>{t("course_detail_safety")}</strong> {course.safety_notice}</span>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="athar-card p-6 space-y-3">
          <h2 className="font-bold">{t("course_detail_objectives")}</h2>
          <ul className="space-y-2 text-sm text-[var(--athar-ink-muted)]">
            {course.learning_objectives.map((obj) => (
              <li key={obj} className="flex gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--athar-atlas)] mt-0.5" />
                <span>{obj}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="athar-card p-6 space-y-3">
          <h2 className="font-bold">{t("course_detail_glossary")}</h2>
          <dl className="space-y-2 text-xs">
            {course.glossary.map((g) => (
              <div key={g.term}>
                <dt className="font-semibold text-[var(--athar-ink)]">{g.term}</dt>
                <dd className="text-[var(--athar-ink-muted)]">{g.definition}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold">{t("course_detail_curriculum")}</h2>
        {course.modules.length === 0 ? (
          <p className="text-sm text-[var(--athar-ink-muted)]">{t("course_detail_empty_curriculum")}</p>
        ) : course.modules.map((mod) => (
          <div key={mod.id} className="athar-card overflow-hidden">
            <div className="border-b border-[var(--athar-border)] bg-[var(--athar-surface-muted)] px-5 py-3.5">
              <h3 className="font-semibold">{mod.title}</h3>
              <p className="text-xs text-[var(--athar-ink-muted)]">{mod.description}</p>
            </div>
            <ul className="divide-y divide-[var(--athar-border)]">
              {mod.lessons.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-[var(--athar-bg)]/50">
                  <div className="space-y-0.5">
                    <Link href={`/learn/${course.slug}/${l.id}`} className="text-sm font-semibold hover:text-[var(--athar-atlas)]">
                      {l.title}
                    </Link>
                    <p className="text-xs text-[var(--athar-ink-muted)]">{l.summary}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {l.completed && <CheckCircle2 className="h-4 w-4 text-[var(--athar-atlas)]" />}
                    <Link
                      href={`/learn/${course.slug}/${l.id}`}
                      className="athar-btn-outline rounded-md px-3 py-1 text-xs font-medium"
                    >
                      {t("course_detail_open_lesson")}
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {course.quizzes?.length > 0 && (
        <section className="athar-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="font-bold flex items-center gap-2">
              <Award className="h-4 w-4 text-[var(--athar-gold)]" /> {course.quizzes[0].title}
            </h3>
            <p className="text-xs text-[var(--athar-ink-muted)]">{course.quizzes[0].description}</p>
          </div>
          <Link
            href={`/assessments/${course.quizzes[0].id}`}
            className="athar-btn-accent rounded-md px-4 py-2 text-xs font-semibold shrink-0 text-center"
          >
            {t("course_detail_take_assessment")}
          </Link>
        </section>
      )}
    </div>
  );
}

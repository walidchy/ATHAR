"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CheckCircle2, Clock, Hammer, ShieldAlert, PlayCircle, Award } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function CourseDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [course, setCourse] = useState<any>(null);
  const [enrolling, setEnrolling] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!params.slug) return;
    apiFetch(`/courses/${params.slug}`)
      .then(setCourse)
      .catch((e) => setError(e.message));
  }, [params.slug]);

  const handleEnrollOrStart = async () => {
    if (!course) return;
    const firstLesson = course.modules?.[0]?.lessons?.[0];
    if (!user) {
      router.push("/login");
      return;
    }
    setEnrolling(true);
    try {
      await apiFetch(`/learning/enroll/${course.id}`, { method: "POST" });
      if (firstLesson) {
        router.push(`/learn/${course.slug}/${firstLesson.id}`);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setEnrolling(false);
    }
  };

  if (error) return <div className="mx-auto max-w-4xl px-4 py-16 text-sm text-[var(--athar-danger)]">{error}</div>;
  if (!course) return <div className="mx-auto max-w-4xl px-4 py-16 text-sm text-[var(--athar-ink-muted)]">Loading course...</div>;

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="athar-card p-8 space-y-5">
        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--athar-ink-muted)]">
          <span className="rounded-full bg-[var(--athar-atlas)]/15 px-2.5 py-0.5 font-medium text-[var(--athar-atlas)]">
            {course.craft_name}
          </span>
          <span className="uppercase">{course.difficulty}</span>
          <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {course.estimated_minutes} min</span>
          <span>v{course.version}</span>
          {course.is_fixture && <span className="text-[var(--athar-gold)]">Original Dev Fixture</span>}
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
            {course.enrolled ? `Continue Learning (${course.progress_percent}%)` : enrolling ? "Enrolling..." : "Enroll & Start Course"}
          </button>
          {course.workshop_slug && (
            <Link
              href={`/workshops/${course.workshop_slug}`}
              className="athar-btn-outline inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold"
            >
              <Hammer className="h-4 w-4" /> Open Linked Workshop
            </Link>
          )}
        </div>
      </div>

      {course.safety_notice && (
        <div className="rounded-lg border border-[var(--athar-warning)]/40 bg-[var(--athar-warning)]/10 p-4 flex gap-3 text-xs leading-relaxed">
          <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--athar-warning)] mt-0.5" />
          <span><strong>Safety Notice:</strong> {course.safety_notice}</span>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="athar-card p-6 space-y-3">
          <h2 className="font-bold">Learning Objectives</h2>
          <ul className="space-y-2 text-sm text-[var(--athar-ink-muted)]">
            {(course.learning_objectives || []).map((obj: string) => (
              <li key={obj} className="flex gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--athar-atlas)] mt-0.5" />
                <span>{obj}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="athar-card p-6 space-y-3">
          <h2 className="font-bold">Glossary</h2>
          <dl className="space-y-2 text-xs">
            {(course.glossary || []).map((g: any) => (
              <div key={g.term}>
                <dt className="font-semibold text-[var(--athar-ink)]">{g.term}</dt>
                <dd className="text-[var(--athar-ink-muted)]">{g.definition}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold">Course Curriculum</h2>
        {course.modules?.map((mod: any) => (
          <div key={mod.id} className="athar-card overflow-hidden">
            <div className="border-b border-[var(--athar-border)] bg-[var(--athar-surface-muted)] px-5 py-3.5">
              <h3 className="font-semibold">{mod.title}</h3>
              <p className="text-xs text-[var(--athar-ink-muted)]">{mod.description}</p>
            </div>
            <ul className="divide-y divide-[var(--athar-border)]">
              {mod.lessons.map((l: any) => (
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
                      Open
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
            Take Assessment
          </Link>
        </section>
      )}
    </div>
  );
}

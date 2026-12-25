"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Award, BookOpen, Hammer, MessageSquare, Sparkles } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (!user) return;
    apiFetch("/learning/dashboard").then(setData).catch(() => {});
  }, [user]);

  if (loading) return <div className="mx-auto max-w-6xl px-4 py-16 text-sm text-[var(--athar-ink-muted)]">Loading session...</div>;
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold">Sign in to view your dashboard</h1>
        <p className="text-sm text-[var(--athar-ink-muted)]">Your active courses, skill mastery, saved designs, and AI Tutor sessions live here.</p>
        <Link href="/login" className="athar-btn-primary inline-block rounded-md px-5 py-2.5 text-sm font-semibold">Sign in</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--athar-atlas)]">Learner Workspace</p>
          <h1 className="text-3xl font-bold mt-1">Welcome, {user.full_name}</h1>
        </div>
        <div className="flex gap-2">
          <Link href="/tutor" className="athar-btn-outline inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold">
            <MessageSquare className="h-3.5 w-3.5" /> AI Tutor
          </Link>
          <Link href="/workshops" className="athar-btn-primary inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold">
            <Hammer className="h-3.5 w-3.5" /> Workshops
          </Link>
        </div>
      </div>

      {!data ? (
        <div className="grid gap-4 md:grid-cols-3">{[1, 2, 3].map((i) => <div key={i} className="athar-card h-36 animate-pulse" />)}</div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-6">
            <section className="athar-card p-6 space-y-4">
              <h2 className="font-bold flex items-center gap-2"><BookOpen className="h-4 w-4 text-[var(--athar-atlas)]" /> Active Courses</h2>
              {data.active_courses.length === 0 ? (
                <p className="text-sm text-[var(--athar-ink-muted)]">
                  You have not enrolled yet. Explore <Link href="/courses" className="text-[var(--athar-atlas)] underline">published courses</Link>.
                </p>
              ) : (
                <div className="space-y-3">
                  {data.active_courses.map((c: any) => (
                    <div key={c.course_id} className="rounded-lg border border-[var(--athar-border)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 flex-1">
                        <Link href={`/courses/${c.slug}`} className="font-semibold text-sm hover:text-[var(--athar-atlas)]">{c.title}</Link>
                        <div className="h-1.5 w-full max-w-xs rounded-full bg-[var(--athar-surface-muted)] overflow-hidden">
                          <div className="h-full bg-[var(--athar-atlas)]" style={{ width: `${c.progress_percent}%` }} />
                        </div>
                        <span className="text-[11px] text-[var(--athar-ink-muted)]">{c.progress_percent}% complete</span>
                      </div>
                      <Link href={`/courses/${c.slug}`} className="athar-btn-outline rounded-md px-3 py-1.5 text-xs font-semibold text-center">
                        Continue
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="athar-card p-6 space-y-4">
              <h2 className="font-bold flex items-center gap-2"><Hammer className="h-4 w-4 text-[var(--athar-terracotta)]" /> Saved Workshop Portfolio</h2>
              {data.projects.length === 0 ? (
                <p className="text-sm text-[var(--athar-ink-muted)]">No saved workshop designs yet. Try Zellige Studio or Woodworking Studio!</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {data.projects.map((p: any) => (
                    <div key={p.id} className="rounded-md border border-[var(--athar-border)] p-3.5 text-xs space-y-1">
                      <p className="font-semibold">{p.title}</p>
                      <p className="text-[var(--athar-ink-muted)]">{p.simulation_slug} • Score: {p.score}%</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className="lg:col-span-4 space-y-6">
            <section className="athar-card p-6 space-y-3">
              <h2 className="font-bold text-sm flex items-center gap-2"><Sparkles className="h-4 w-4 text-[var(--athar-gold)]" /> Recommended Next</h2>
              {data.recommendations.map((r: any) => (
                <Link key={r.slug} href={`/courses/${r.slug}`} className="block rounded-md bg-[var(--athar-surface-muted)] p-3 hover:opacity-90 space-y-1">
                  <p className="text-xs font-semibold">{r.title}</p>
                  <p className="text-[11px] text-[var(--athar-ink-muted)]">{r.reason}</p>
                </Link>
              ))}
            </section>

            <section className="athar-card p-6 space-y-3">
              <h2 className="font-bold text-sm">Skills Developing</h2>
              {data.skills.length === 0 ? (
                <p className="text-xs text-[var(--athar-ink-muted)]">Enroll in a course or take a quiz to track skill mastery.</p>
              ) : (
                <ul className="space-y-2.5 text-xs">
                  {data.skills.map((s: any) => (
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
              <h2 className="font-bold text-sm flex items-center gap-1.5"><Award className="h-4 w-4 text-[var(--athar-gold)]" /> Milestones</h2>
              {data.achievements.length === 0 ? (
                <p className="text-xs text-[var(--athar-ink-muted)]">Complete lessons or workshops to earn digital milestones.</p>
              ) : (
                data.achievements.map((a: any) => (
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

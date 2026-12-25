"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { BookOpen, Hammer, Network, ShieldAlert, Wrench } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function CraftDetailPage() {
  const params = useParams<{ slug: string }>();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!params.slug) return;
    apiFetch(`/crafts/${params.slug}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [params.slug]);

  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center space-y-3">
        <h1 className="text-2xl font-bold">Craft not found</h1>
        <p className="text-sm text-[var(--athar-ink-muted)]">{error}</p>
        <Link href="/crafts" className="athar-btn-primary inline-block rounded-md px-4 py-2 text-sm">
          Back to Crafts
        </Link>
      </div>
    );
  }

  if (!data) {
    return <div className="mx-auto max-w-6xl px-4 py-16 text-sm text-[var(--athar-ink-muted)]">Loading craft details...</div>;
  }

  const { craft, courses, skills } = data;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--athar-ink-muted)]">
          <Link href="/crafts" className="hover:underline">Crafts</Link>
          <span>/</span>
          <span>{craft.name_en}</span>
        </div>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-4xl font-bold">{craft.name_en}</h1>
            <p className="text-xl text-[var(--athar-terracotta)]" lang="ar">{craft.name_ar}</p>
            <p className="max-w-2xl text-sm text-[var(--athar-ink-muted)] leading-relaxed">{craft.summary_en}</p>
          </div>
          <div className="flex gap-2.5">
            {craft.workshop_slug && (
              <Link
                href={`/workshops/${craft.workshop_slug}`}
                className="athar-btn-accent inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold"
              >
                <Hammer className="h-4 w-4" /> Enter Workshop
              </Link>
            )}
            <Link
              href={`/knowledge-map?craft=${craft.slug}`}
              className="athar-btn-outline inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold"
            >
              <Network className="h-4 w-4" /> Knowledge Graph
            </Link>
          </div>
        </div>
      </div>

      {craft.safety_notice && (
        <div className="rounded-lg border border-[var(--athar-warning)]/40 bg-[var(--athar-warning)]/10 p-4 flex gap-3 text-xs leading-relaxed">
          <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--athar-warning)] mt-0.5" />
          <div>
            <strong className="text-[var(--athar-ink)]">Safety Notice: </strong>
            <span className="text-[var(--athar-ink-muted)]">{craft.safety_notice}</span>
          </div>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="athar-card p-6 space-y-3">
          <h2 className="font-semibold flex items-center gap-2 text-sm">
            <Wrench className="h-4 w-4 text-[var(--athar-atlas)]" /> Tools
          </h2>
          <ul className="flex flex-wrap gap-2">
            {(craft.tools || []).map((t: string) => (
              <li key={t} className="rounded-md bg-[var(--athar-surface-muted)] px-2.5 py-1 text-xs">{t}</li>
            ))}
          </ul>
        </div>
        <div className="athar-card p-6 space-y-3">
          <h2 className="font-semibold text-sm">Materials</h2>
          <ul className="flex flex-wrap gap-2">
            {(craft.materials || []).map((m: string) => (
              <li key={m} className="rounded-md bg-[var(--athar-surface-muted)] px-2.5 py-1 text-xs">{m}</li>
            ))}
          </ul>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold">Structured Courses</h2>
        <div className="grid gap-5 md:grid-cols-2">
          {courses.map((c: any) => (
            <div key={c.id} className="athar-card p-6 space-y-3">
              <div className="flex items-center justify-between text-xs text-[var(--athar-ink-muted)]">
                <span className="uppercase font-medium">{c.difficulty}</span>
                <span>{c.estimated_minutes} min</span>
              </div>
              <h3 className="text-xl font-bold">{c.title}</h3>
              <p className="text-xs text-[var(--athar-ink-muted)] leading-relaxed">{c.description}</p>
              {c.is_fixture && (
                <p className="text-[11px] text-[var(--athar-gold)]">
                  Original ATHAR development fixture (license-clean)
                </p>
              )}
              <Link
                href={`/courses/${c.slug}`}
                className="athar-btn-primary inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold"
              >
                <BookOpen className="h-3.5 w-3.5" /> View Course
              </Link>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold">Digital Skill Twin Foundations</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {skills.map((s: any) => (
            <div key={s.id} className="athar-card p-5 space-y-2">
              <span className="text-[11px] uppercase tracking-wider text-[var(--athar-atlas)] font-semibold">
                {s.difficulty}
              </span>
              <h3 className="font-semibold text-sm">{s.name}</h3>
              <p className="text-xs text-[var(--athar-ink-muted)]" lang="ar">{s.name_ar}</p>
              <p className="text-xs text-[var(--athar-ink-muted)] leading-relaxed">{s.description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

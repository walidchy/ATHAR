"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  Compass,
  Hammer,
  Network,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

interface CraftItem {
  id: string;
  slug: string;
  name_en: string;
  name_fr: string;
  name_ar: string;
  summary_en: string;
  summary_fr: string;
  summary_ar: string;
  origin_region: string;
  accent_color: string;
  workshop_slug: string | null;
}

const LIFECYCLE = [
  { step: "capture", desc: "step_capture_desc" },
  { step: "understand", desc: "step_understand_desc" },
  { step: "structure", desc: "step_structure_desc" },
  { step: "learn", desc: "step_learn_desc" },
  { step: "practice", desc: "step_practice_desc" },
  { step: "validate", desc: "step_validate_desc" },
  { step: "connect", desc: "step_connect_desc" },
  { step: "empower", desc: "step_empower_desc" },
];

function InteractiveKhatamHero({ t }: { t: (key: string) => string }) {
  const [angle, setAngle] = useState(45);
  return (
    <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-[1.75rem] border border-[var(--athar-border)] bg-[var(--athar-surface)] p-6 shadow-xl shadow-[var(--athar-charcoal)]/10 sm:p-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-[var(--athar-gold)]/10 blur-3xl"
      />
      <div className="relative mb-2 flex w-full max-w-[300px] items-center justify-between gap-3">
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--athar-ink-muted)]">
          {t("geometry_label")}
        </span>
        <span className="rounded-full border border-[var(--athar-border)] bg-[var(--athar-bg)] px-2.5 py-1 text-[10px] font-mono font-semibold text-[var(--athar-atlas)]">
          {t("symmetry_label")}
        </span>
      </div>
      <svg
        viewBox="0 0 320 320"
        className="relative h-auto w-full max-w-[300px]"
        role="img"
        aria-label="Interactive Moroccan Khatam eight-point star geometry"
      >
        <defs>
          <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="currentColor" strokeOpacity="0.08" strokeWidth="0.8" />
          </pattern>
        </defs>
        <rect width="320" height="320" fill="url(#grid)" rx="12" />
        <circle cx="160" cy="160" r="118" fill="none" stroke="#B58B50" strokeWidth="1" strokeDasharray="4 4" />
        <circle cx="160" cy="160" r="82" fill="none" stroke="#27594D" strokeWidth="1.2" opacity="0.5" />
        {/* First square */}
        <rect
          x="90"
          y="90"
          width="140"
          height="140"
          fill="#27594D"
          fillOpacity="0.16"
          stroke="#27594D"
          strokeWidth="2.5"
        />
        {/* Interactive rotated square */}
        <rect
          x="90"
          y="90"
          width="140"
          height="140"
          fill="#A65C39"
          fillOpacity="0.16"
          stroke="#A65C39"
          strokeWidth="2.5"
          transform={`rotate(${angle} 160 160)`}
          className="transition-transform duration-200 motion-reduce:transition-none"
        />
        {/* Center rosette */}
        <polygon
          points="160,118 202,160 160,202 118,160"
          fill="#201B15"
          stroke="#E8CBA1"
          strokeWidth="2"
          transform={`rotate(${angle / 2} 160 160)`}
        />
        <circle cx="160" cy="160" r="10" fill="#E8CBA1" />
        <circle cx="160" cy="160" r="4" fill="#27594D" />
      </svg>

      <div className="mt-5 w-full max-w-[280px] space-y-2">
        <div className="flex items-center justify-between text-xs text-[var(--athar-ink-muted)]">
          <span>{t("rotation_label")}</span>
          <span className="font-mono font-semibold text-[var(--athar-ink)]">{angle}°</span>
        </div>
        <input
          type="range"
          min={0}
          max={90}
          value={angle}
          onChange={(e) => setAngle(Number(e.target.value))}
          className="w-full accent-[var(--athar-atlas)]"
          aria-label={t("rotate_star")}
          aria-valuetext={`${angle} degrees`}
        />
        <p className="text-center text-xs text-[var(--athar-ink-muted)]">
          {Math.abs(angle - 45) <= 2
            ? t("star_formed")
            : t("star_instruction")}
        </p>
      </div>
    </div>
  );
}

export default function HomePage() {
  const { t, locale } = useI18n();
  const [crafts, setCrafts] = useState<CraftItem[]>([]);

  useEffect(() => {
    apiFetch<CraftItem[]>("/crafts")
      .then(setCrafts)
      .catch(() => setCrafts([]));
  }, []);

  const craftName = (c: CraftItem) =>
    locale === "ar" ? c.name_ar : locale === "fr" ? c.name_fr : c.name_en;
  const craftSummary = (c: CraftItem) =>
    locale === "ar" ? c.summary_ar : locale === "fr" ? c.summary_fr : c.summary_en;

  return (
    <div>
      {/* HERO */}
      <section className="athar-pattern-bg relative isolate overflow-hidden border-b border-[var(--athar-border)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 top-0 -z-10 h-[34rem] w-[34rem] rounded-full bg-[var(--athar-gold)]/10 blur-3xl"
        />
        <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="space-y-6 lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--athar-gold)]/50 bg-[var(--athar-surface)] px-3.5 py-1 text-xs font-medium text-[var(--athar-ink)]">
              <span className="h-2 w-2 rounded-full bg-[var(--athar-terracotta)]" />
              {t("hero_eyebrow")}
            </div>

            <h1 className="max-w-3xl font-[var(--font-manrope)] text-4xl font-bold leading-[1.08] tracking-tight text-[var(--athar-ink)] sm:text-5xl lg:text-6xl">
              {t("hero_title")}
            </h1>

            <p className="max-w-2xl text-lg leading-relaxed text-[var(--athar-ink-muted)]">
              {t("hero_desc")}
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/crafts"
                className="athar-btn-primary inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold"
              >
                {t("hero_cta_primary")}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/workshops"
                className="athar-btn-outline inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold"
              >
                <Compass className="h-4 w-4" />
                {t("hero_cta_secondary")}
              </Link>
            </div>

            <div className="grid gap-2 pt-3 text-xs text-[var(--athar-ink-muted)] sm:grid-cols-3">
              <span className="inline-flex items-center gap-2 rounded-lg border border-[var(--athar-border)] bg-[var(--athar-surface)]/75 px-3 py-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--athar-atlas)]" />
                {t("proof_rights")}
              </span>
              <span className="inline-flex items-center gap-2 rounded-lg border border-[var(--athar-border)] bg-[var(--athar-surface)]/75 px-3 py-2">
                <Sparkles className="h-4 w-4 shrink-0 text-[var(--athar-terracotta)]" />
                {t("proof_languages")}
              </span>
              <span className="inline-flex items-center gap-2 rounded-lg border border-[var(--athar-border)] bg-[var(--athar-surface)]/75 px-3 py-2">
                <Network className="h-4 w-4 shrink-0 text-[var(--athar-gold)]" />
                {t("proof_practice")}
              </span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-5"
          >
            <InteractiveKhatamHero t={t} />
          </motion.div>
        </div>
      </section>

      {/* PROBLEM & PHILOSOPHY */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid items-start gap-10 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--athar-terracotta)]">
              {t("mission_label")}
            </p>
            <h2 className="font-[var(--font-manrope)] text-3xl font-bold tracking-tight">{t("problem_title")}</h2>
          </div>
          <div className="space-y-4 text-base leading-relaxed text-[var(--athar-ink-muted)] lg:col-span-7">
            <p>{t("problem_desc")}</p>
            <p>{t("mission_detail")}</p>
          </div>
        </div>
      </section>

      {/* FEATURED CRAFTS */}
      <section className="border-y border-[var(--athar-border)] bg-[var(--athar-surface)] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--athar-atlas)]">
                {t("crafts_label")}
              </p>
              <h2 className="mt-1 font-[var(--font-manrope)] text-3xl font-bold tracking-tight">{t("featured_crafts")}</h2>
            </div>
            <Link href="/crafts" className="inline-flex items-center gap-1 text-sm font-medium text-[var(--athar-atlas)] hover:underline">
              {t("crafts_view_all")} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {(crafts.length > 0
              ? crafts
              : [
                  {
                    id: "fallback-zel",
                    slug: "moroccan-zellige",
                    name_en: "Moroccan Zellige",
                    name_fr: "Zellige Marocain",
                    name_ar: "الزليج المغربي",
                    summary_en: "Precision geometric mosaic art uniting radial symmetry, proportional grids, and glazed terracotta.",
                    summary_fr: "Art de la mosaïque géométrique marocaine.",
                    summary_ar: "فن الفسيفساء الهندسية المغربية.",
                    origin_region: "Fez & Meknes, Morocco",
                    accent_color: "#27594D",
                    workshop_slug: "zellige-studio",
                  },
                  {
                    id: "fallback-wood",
                    slug: "woodworking",
                    name_en: "Woodworking",
                    name_fr: "Menuiserie",
                    name_ar: "النجارة",
                    summary_en: "Foundational timber craft covering species, measurement math, joinery logic, and stool assembly.",
                    summary_fr: "Fondamentaux du travail du bois et de l'assemblage.",
                    summary_ar: "أساسيات النجارة والقياس والتجميع.",
                    origin_region: "Atlas & Rif Regions, Morocco",
                    accent_color: "#A65C39",
                    workshop_slug: "woodworking-studio",
                  },
                ]
            ).map((craft, index) => (
              <div
                key={craft.id}
                className="athar-card group relative flex flex-col justify-between space-y-5 overflow-hidden p-6 transition duration-300 hover:-translate-y-1 hover:shadow-xl sm:p-7"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-12 -top-16 h-40 w-40 rounded-full opacity-[0.08] blur-2xl transition duration-300 group-hover:scale-125"
                  style={{ backgroundColor: craft.accent_color }}
                />
                <div className="space-y-3">
                  <div className="relative flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--athar-ink-muted)]">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: craft.accent_color }}
                      />
                      {craft.origin_region}
                    </span>
                    <span className="text-xs font-mono text-[var(--athar-ink-muted)]">ATHAR / 0{index + 1}</span>
                  </div>
                  <h3 className="relative font-[var(--font-manrope)] text-2xl font-bold">{craftName(craft)}</h3>
                  <p className="text-sm leading-relaxed text-[var(--athar-ink-muted)]">
                    {craftSummary(craft)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    href={`/crafts/${craft.slug}`}
                    className="athar-btn-primary inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    {t("craft_explore")}
                  </Link>
                  {craft.workshop_slug && (
                    <Link
                      href={`/workshops/${craft.workshop_slug}`}
                      className="athar-btn-outline inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold"
                    >
                      <Hammer className="h-3.5 w-3.5" />
                      {t("craft_workshop")}
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* LIFECYCLE */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-8">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--athar-gold)]">
            {t("lifecycle_label")}
          </p>
          <h2 className="font-[var(--font-manrope)] text-3xl font-bold tracking-tight">{t("lifecycle_title")}</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {LIFECYCLE.map((item, idx) => (
            <div key={item.step} className="athar-card p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-[var(--athar-ink-muted)]">0{idx + 1}</span>
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--athar-atlas)]">
                  {t(`step_${item.step}`)}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--athar-ink-muted)]">{t(item.desc)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* WORKSHOP PREVIEW */}
      <section className="border-t border-[var(--athar-border)] bg-[var(--athar-charcoal)] text-[#F5EFE4] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-2 items-center">
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#E8CBA1]">
              {t("workshop_label")}
            </p>
            <h2 className="font-[var(--font-manrope)] text-3xl font-bold tracking-tight">{t("workshop_preview_title")}</h2>
            <p className="text-sm leading-relaxed text-[#C7B9A4]">{t("workshop_preview_desc")}</p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/workshops/zellige-studio"
                className="rounded-lg bg-[#27594D] hover:bg-[#337263] px-5 py-2.5 text-sm font-semibold text-[#F5EFE4] transition-colors"
              >
                {t("workshop_zellige_cta")}
              </Link>
              <Link
                href="/workshops/woodworking-studio"
                className="rounded-lg border border-[#534637] hover:bg-[#2B241C] px-5 py-2.5 text-sm font-semibold text-[#F5EFE4] transition-colors"
              >
                {t("workshop_woodworking_cta")}
              </Link>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[#3B3228] bg-[#201B15] p-5 space-y-2">
              <h3 className="font-semibold text-[#E8CBA1]">{t("zellige_title")}</h3>
              <p className="text-xs leading-relaxed text-[#C7B9A4]">{t("zellige_desc")}</p>
            </div>
            <div className="rounded-xl border border-[#3B3228] bg-[#201B15] p-5 space-y-2">
              <h3 className="font-semibold text-[#E8CBA1]">{t("woodworking_title")}</h3>
              <p className="text-xs leading-relaxed text-[#C7B9A4]">{t("woodworking_desc")}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-[1.75rem] border border-[var(--athar-border)] bg-[var(--athar-surface)] px-6 py-10 shadow-sm sm:px-10 sm:py-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 -right-16 h-64 w-64 rounded-full bg-[var(--athar-atlas)]/10 blur-3xl"
          />
          <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--athar-terracotta)]">
                {t("closing_label")}
              </p>
              <h2 className="font-[var(--font-manrope)] text-3xl font-bold tracking-tight sm:text-4xl">
                {t("closing_title")}
              </h2>
              <p className="text-sm leading-relaxed text-[var(--athar-ink-muted)]">{t("closing_desc")}</p>
            </div>
            <Link
              href="/crafts"
              className="athar-btn-primary inline-flex shrink-0 items-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold"
            >
              {t("closing_cta")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

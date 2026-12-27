"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { ArrowRight, Check, Hammer, Mic, Play, ShieldAlert, X } from "lucide-react";
import { Figure } from "@/components/figures";
import { useT } from "@/i18n/client";
import { clock, cx } from "@/lib/format";
import { paragraphs, type Block, type Option } from "@/lib/learn";
import { Said, useTongue } from "./tongue";

/**
 * A question inside the lesson itself. Its answer travels with the page, so it tests the
 * reader and nothing else: no mark is kept and no skill moves.
 */
export function QuickCheck({
  check,
}: {
  check: { prompt: string; options: Option[]; answer: string; explain: string };
}) {
  const { t } = useT();
  const written = useTongue();
  const [picked, setPicked] = useState<string | null>(null);
  const right = picked === check.answer;
  const id = useId();
  return (
    <section className="panel p-5" aria-labelledby={`${id}-q`}>
      <p className="eyebrow">{t("learn.block.check")}</p>
      <p id={`${id}-q`} className="display mt-2 text-xl" {...written}>
        {check.prompt}
      </p>
      <div className="mt-4 grid gap-2" role="group" aria-labelledby={`${id}-q`}>
        {check.options.map((option) => {
          const on = picked === option.key;
          return (
            <button
              key={option.key}
              type="button"
              aria-pressed={on}
              onClick={() => setPicked(option.key)}
              className={cx(
                "flex items-start gap-3 border p-3 text-start transition-colors",
                on ? "border-fg" : "border-line hover:border-fg",
              )}
              style={
                on
                  ? { borderInlineStartWidth: 4, borderInlineStartColor: right ? "var(--ok)" : "var(--warn)" }
                  : undefined
              }
            >
              <span
                className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center border border-line text-xs font-semibold uppercase"
                aria-hidden="true"
              >
                {on ? right ? <Check size={15} /> : <X size={15} /> : option.key}
              </span>
              <span>
                <Said>{option.label}</Said>
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 min-h-[1.6em] text-[0.95rem]" aria-live="polite">
        {picked &&
          (right ? (
            <>
              <strong>{t("learn.block.right")}</strong> <Said>{check.explain}</Said>
            </>
          ) : (
            t("learn.block.wrong")
          ))}
      </p>
      <p className="mt-1 text-xs text-muted">{t("learn.block.checkHelp")}</p>
    </section>
  );
}

/**
 * The way out of the page and onto the bench, to the one exercise this lesson prepares.
 * Before the lesson is published its exercise is closed too: the card then says so and leads nowhere.
 */
export function BenchCard({
  workshop,
  closed,
}: {
  workshop: { slug: string; challenge: string; body: string };
  closed?: boolean;
}) {
  const { t } = useT();
  return (
    <section className="cut cut-lg p-5 sm:p-6" style={{ background: "var(--env-deep)", color: "#F5EFE4" }}>
      <p className="flex items-center gap-2 text-[0.72rem] font-semibold uppercase tracking-[0.16em] opacity-75">
        <Hammer size={14} aria-hidden="true" />
        {t("learn.block.bench")}
      </p>
      <p className="display mt-2 text-xl">
        <Said>{workshop.body}</Said>
      </p>
      {closed ? (
        <p className="mt-4 text-[0.95rem] opacity-80">{t("learn.block.exerciseLater")}</p>
      ) : (
        <Link
          href={`/workshops/${workshop.slug}?challenge=${encodeURIComponent(workshop.challenge)}`}
          className="btn mt-5"
          style={{ background: "#F5EFE4", borderColor: "#F5EFE4", color: "var(--env-deep)" }}
        >
          {t("learn.block.openExercise")}
          <ArrowRight size={16} aria-hidden="true" className="rtl:rotate-180" />
        </Link>
      )}
    </section>
  );
}

type HeadingLevel = "h2" | "h3" | "h4";
/** a heading set lower on the page is also set smaller: [a heading of the text, the title of a step] */
const HEADING_SIZE: Record<HeadingLevel, [string, string]> = {
  h2: ["text-2xl", "text-xl"],
  h3: ["text-xl", "text-xl"],
  // the site's heading face stops at h3: a fourth level asks for it by name
  h4: ["display text-lg", "display text-lg"],
};

/**
 * One step of a recording: the picture of that moment, the words that were said, the tools
 * that were named, and the way to the moment itself.
 */
function Clip({
  block,
  n,
  names,
  onSeek,
  Heading,
}: {
  block: Extract<Block, { type: "clip" }>;
  n: number;
  names: Map<string, string>;
  onSeek?: (seconds: number) => void;
  Heading: HeadingLevel;
}) {
  const { t } = useT();
  const { lang } = useTongue();
  const named = [...block.tools, ...block.materials].map((id) => names.get(id) ?? id);
  return (
    <section className="panel grid gap-x-5 gap-y-3 p-4 sm:grid-cols-[12rem_minmax(0,1fr)] sm:p-5">
      {block.keyframe ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/v1/media/${encodeURIComponent(block.keyframe)}`}
          alt={t("learn.block.picture", { time: clock(block.start_seconds) })}
          loading="lazy"
          className="aspect-video w-full bg-[var(--line)] object-cover"
        />
      ) : (
        <span className="hidden sm:block" aria-hidden="true" />
      )}
      <div className="min-w-0">
        <p className="eyebrow">
          {t("learn.block.step", { n })} ·{" "}
          <bdi>{t("learn.block.span", { from: clock(block.start_seconds), to: clock(block.end_seconds) })}</bdi>
        </p>
        {/* what was said keeps the direction of its own letters, whatever the page reads in */}
        <Heading className={cx("mt-1.5", HEADING_SIZE[Heading][1])} dir="auto" lang={lang}>
          {block.title}
        </Heading>
        <blockquote className="mt-2 border-s-2 border-[var(--env-accent2)] ps-3 text-[1.02rem]" dir="auto" lang={lang}>
          {block.body}
        </blockquote>
        {named.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {named.map((name) => (
              <li key={name} className="chip">
                {name}
              </li>
            ))}
          </ul>
        )}
        {onSeek && (
          <button type="button" className="btn btn-ghost btn-sm mt-3" onClick={() => onSeek(block.start_seconds)}>
            <Play size={14} aria-hidden="true" />
            {t("learn.block.watch")}
          </button>
        )}
      </div>
    </section>
  );
}

/**
 * A lesson as it was written: words, a figure to move, a question, the bench, a warning.
 * A lesson drafted from a recording also has its steps, each one opening its own moment.
 */
export function Blocks({
  blocks,
  onSeek,
  unpublished,
  heading: Heading = "h2",
}: {
  blocks: Block[];
  /** given when the lesson's recording can be played here */ onSeek?: (seconds: number) => void;
  /** read by a reviewer before any learner: what opens with publication is shown closed */ unpublished?: boolean;
  /** the level of the lesson's own headings, for a page that puts the lesson under a heading of its own */
  heading?: HeadingLevel;
}) {
  const { t } = useT();
  const written = useTongue();
  // the lesson names its tools once: a step only carries their ids
  const names = new Map(
    blocks.flatMap((block) => (block.type === "terms" ? block.terms.map((term) => [term.id, term.name] as const) : [])),
  );
  let step = 0;
  return (
    <div className="space-y-8">
      {blocks.map((block, i) => {
        switch (block.type) {
          case "clip":
            step += 1;
            return <Clip key={i} block={block} n={step} names={names} onSeek={onSeek} Heading={Heading} />;
          case "text":
            return (
              <div key={i} className="prose-athar text-[1.08rem]" {...written}>
                {block.heading && <Heading className={cx("mb-3", HEADING_SIZE[Heading][0])}>{block.heading}</Heading>}
                {paragraphs(block.body).map((text, n) => (
                  <p key={n}>{text}</p>
                ))}
              </div>
            );
          case "figure":
            return <Figure key={i} name={block.figure} caption={block.caption} />;
          case "check":
            return <QuickCheck key={i} check={block} />;
          case "workshop":
            return <BenchCard key={i} workshop={block} closed={unpublished} />;
          case "terms":
            return block.terms.length > 0 ? (
              <div key={i}>
                <p className="eyebrow">{t("learn.block.terms")}</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {block.terms.map((term) => (
                    <li key={term.id} className="chip">
                      {term.name}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null;
          case "warning": {
            // a warning spoken in the recording is quoted as it was said, with the moment it was said at
            const said = block.origin === "said";
            return (
              <div
                key={i}
                role="note"
                className="panel flex gap-3 p-4"
                style={{ borderInlineStartWidth: 4, borderInlineStartColor: "var(--warn)" }}
              >
                {said ? (
                  <Mic size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
                ) : (
                  <ShieldAlert size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="font-semibold">
                    {t("learn.block.warning")}
                    {said && <span className="font-normal text-muted"> · {t("learn.block.said")}</span>}
                  </p>
                  <p className="text-[0.95rem]" dir="auto" lang={said ? written.lang : undefined}>
                    {said ? `“${block.body}”` : block.body}
                  </p>
                  {said && block.at_seconds != null && onSeek && (
                    <button
                      type="button"
                      className="mt-1 inline-flex min-h-6 items-center text-sm font-semibold text-[var(--env-text)] underline-offset-4 hover:underline"
                      onClick={() => onSeek(block.at_seconds!)}
                    >
                      {t("learn.video.jump", { time: clock(block.at_seconds) })}
                    </button>
                  )}
                </div>
              </div>
            );
          }
          default:
            return null;
        }
      })}
    </div>
  );
}

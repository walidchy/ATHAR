"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Hammer, Mic, Play, ShieldAlert } from "lucide-react";
import { BenchDrawing } from "@/components/BenchDrawing";
import { Figure } from "@/components/figures";
import { PlayStar } from "@/components/film/PlayStar";
import { QuickCheck } from "@/components/learn/QuickCheck";
import { StarMark } from "@/components/space/StarMark";
import { EnvPanel } from "@/components/ui";
import { useT } from "@/i18n/client";
import { capital, clock, cx, listOf } from "@/lib/format";
import { paragraphs, repeats, type Block } from "@/lib/learn";
import type { Environment, OpenWorkshop } from "@/lib/types";
import { Said, useTongue } from "./tongue";

/** The bench a lesson leads to, in the colours of its craft. */
export interface Bench {
  env: Environment;
  shop: OpenWorkshop;
}

/**
 * The way out of the page and onto the bench, to the one exercise this lesson prepares.
 * Before the lesson is published its exercise is closed too: the card then says so and leads nowhere.
 */
function BenchCard({
  workshop,
  bench,
  closed,
}: {
  workshop: { slug: string; challenge: string; body: string };
  bench?: Bench | null;
  closed?: boolean;
}) {
  const { t } = useT();
  const exercise = bench?.shop.challenges.find((item) => item.id === workshop.challenge);
  const words = (
    <div>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ivory/85">
        <Hammer size={15} aria-hidden="true" />
        {t("learn.block.bench")}
        {exercise && exercise.minutes > 0 && <span className="ms-2">{t("unit.min", { n: exercise.minutes })}</span>}
        {exercise?.passed && <span className="ms-2 font-semibold text-ivory">{t("learn.block.passed")}</span>}
      </p>
      <p className="display mt-2.5 text-2xl">
        <Said>{workshop.body}</Said>
      </p>
      {closed ? (
        <p className="mt-4 text-ui text-ivory/85">{t("learn.block.exerciseLater")}</p>
      ) : (
        <Link
          href={`/workshops/${workshop.slug}?challenge=${encodeURIComponent(workshop.challenge)}`}
          className="btn btn-gold mt-6"
        >
          {t("learn.block.openExercise")}
        </Link>
      )}
    </div>
  );
  if (!bench) {
    return (
      <section className="cut cut-lg p-6 text-ivory sm:p-8" style={{ background: "var(--env-deep)" }}>
        {words}
      </section>
    );
  }
  return (
    <section>
      <EnvPanel env={bench.env} className="cut cut-lg">
        <div className="grid items-center gap-x-10 gap-y-6 p-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,13rem)] sm:p-8">
          {words}
          <BenchDrawing kind={bench.shop.kind} env={bench.env} className="hidden h-auto w-full sm:block" />
        </div>
      </EnvPanel>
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

type Clip = Extract<Block, { type: "clip" }>;

/**
 * One step of a recording: the words that were said, the tools that were named, and the picture of that moment,
 * which plays it.
 */
function Step({
  block,
  n,
  names,
  onSeek,
  Heading,
}: {
  block: Clip;
  n: number;
  names: Map<string, string>;
  onSeek?: (seconds: number) => void;
  Heading: HeadingLevel;
}) {
  const { t, locale } = useT();
  const { lang } = useTongue();
  const named = [...block.tools, ...block.materials].map((id) => names.get(id) ?? id);
  const picture = block.keyframe && `/api/v1/media/${encodeURIComponent(block.keyframe)}`;
  const watch = onSeek && (() => onSeek(block.start_seconds));
  // a title taken from the words themselves would only say them twice
  const own = !repeats(block.title, block.body);
  return (
    <li className="starline-step">
      <StarMark state="begun" />
      <div className={cx("grid gap-x-8 gap-y-4", picture && "sm:grid-cols-[minmax(0,1fr)_14rem]")}>
        <div className="min-w-0">
          <p className="flex flex-wrap gap-x-3 text-sm text-muted">
            <span className="font-semibold">{t("learn.block.step", { n })}</span>
            <bdi className="tabular-nums">
              {t("learn.block.span", { from: clock(block.start_seconds), to: clock(block.end_seconds) })}
            </bdi>
          </p>
          {/* what was said keeps the direction of its own letters, whatever the page reads in */}
          {own && (
            <Heading className={cx("mt-1", HEADING_SIZE[Heading][1])} dir="auto" lang={lang}>
              {block.title}
            </Heading>
          )}
          <p className={cx("mt-1.5", !own && "text-lg")} dir="auto" lang={lang}>
            <q>{block.body}</q>
          </p>
          {named.length > 0 && <p className="mt-2 text-sm text-muted">{capital(listOf(named, locale))}</p>}
          {watch && !picture && (
            <button type="button" className="btn btn-ghost btn-sm mt-3" onClick={watch}>
              <Play size={14} aria-hidden="true" />
              {t("learn.block.watch")}
            </button>
          )}
        </div>
        {picture &&
          (watch ? (
            <button
              type="button"
              className="film self-start"
              aria-label={`${t("learn.block.watch")}: ${t("learn.block.step", { n })}`}
              onClick={watch}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={picture} alt="" loading="lazy" />
              <PlayStar small />
            </button>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={picture}
              alt={t("learn.block.picture", { time: clock(block.start_seconds) })}
              loading="lazy"
              className="aspect-video w-full self-start bg-line object-cover"
            />
          ))}
      </div>
    </li>
  );
}

/** Something to be careful of. One spoken in the recording is quoted as it was said, with the moment it was said at. */
function Warning({
  block,
  onSeek,
}: {
  block: Extract<Block, { type: "warning" }>;
  onSeek?: (seconds: number) => void;
}) {
  const { t } = useT();
  const written = useTongue();
  const said = block.origin === "said";
  const Sign = said ? Mic : ShieldAlert;
  return (
    <div role="note" className="notice notice-warn">
      <Sign size={20} aria-hidden="true" className="notice-sign" />
      <div className="min-w-0">
        <p className="flex flex-wrap gap-x-3">
          <span className="font-semibold">{t("learn.block.warning")}</span>
          {said && <span className="text-muted">{t("learn.block.said")}</span>}
        </p>
        <p className="text-ui" dir="auto" lang={said ? written.lang : undefined}>
          {said ? <q>{block.body}</q> : block.body}
        </p>
        {said && block.at_seconds != null && onSeek && (
          <button type="button" className="link mt-1 text-sm text-envtext" onClick={() => onSeek(block.at_seconds!)}>
            {t("learn.video.jump", { time: clock(block.at_seconds) })}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * A lesson as it was written: words, a figure to move, a question, the bench, a warning.
 * A lesson drafted from a recording also has its steps, each one opening its own moment.
 */
export function Blocks({
  blocks,
  bench,
  onSeek,
  unpublished,
  heading: Heading = "h2",
}: {
  blocks: Block[];
  bench?: Bench | null;
  /** given when the lesson's recording can be played here */ onSeek?: (seconds: number) => void;
  /** read by a reviewer before any learner: what opens with publication is shown closed */ unpublished?: boolean;
  /** the level of the lesson's own headings, for a page that puts the lesson under a heading of its own */
  heading?: HeadingLevel;
}) {
  const { t, locale } = useT();
  const written = useTongue();
  // the lesson names its tools once: a step only carries their ids
  const names = new Map(
    blocks.flatMap((block) => (block.type === "terms" ? block.terms.map((term) => [term.id, term.name] as const) : [])),
  );
  let steps = 0;
  const shown: ReactNode[] = [];
  blocks.forEach((block, i) => {
    switch (block.type) {
      case "clip": {
        // steps that follow one another are one list, joined by its line
        if (blocks[i - 1]?.type === "clip") return;
        const end = blocks.findIndex((other, n) => n > i && other.type !== "clip");
        const run = blocks.slice(i, end < 0 ? undefined : end) as Clip[];
        const first = steps + 1;
        steps += run.length;
        shown.push(
          <ol key={i} start={first} className="starline starline-open">
            {run.map((clip, n) => (
              <Step key={clip.step} block={clip} n={first + n} names={names} onSeek={onSeek} Heading={Heading} />
            ))}
          </ol>,
        );
        return;
      }
      case "text":
        shown.push(
          <div key={i} className="prose-athar text-lg" {...written}>
            {block.heading && <Heading className={cx("mb-3", HEADING_SIZE[Heading][0])}>{block.heading}</Heading>}
            {paragraphs(block.body).map((text, n) => (
              <p key={n}>{text}</p>
            ))}
          </div>,
        );
        return;
      case "figure":
        shown.push(<Figure key={i} name={block.figure} caption={block.caption} />);
        return;
      case "check":
        shown.push(<QuickCheck key={i} check={block} />);
        return;
      case "workshop":
        shown.push(<BenchCard key={i} workshop={block} bench={bench} closed={unpublished} />);
        return;
      case "terms":
        if (block.terms.length === 0) return;
        shown.push(
          <p key={i} className="text-ui">
            <span className="text-muted">{t("learn.block.terms")}</span>{" "}
            {listOf(
              block.terms.map((term) => term.name),
              locale,
            )}
          </p>,
        );
        return;
      case "warning":
        shown.push(<Warning key={i} block={block} onSeek={onSeek} />);
    }
  });
  return <div className="space-y-9">{shown}</div>;
}

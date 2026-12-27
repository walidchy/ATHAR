import Link from "next/link";
import {
  ArrowRight,
  Check,
  Clock,
  ExternalLink,
  FileText,
  Film,
  Hammer,
  MapPin,
  Mic,
  Package,
  ShieldAlert,
} from "lucide-react";
import { AskSources } from "@/components/AskSources";
import { PathSteps } from "@/components/PathSteps";
import { Star } from "@/components/Logo";
import { WorldCard } from "@/components/WorldCard";
import { WorldMap } from "@/components/world/WorldMap";
import { Crumbs, EnvPanel, EnvScope, LevelMark, Meter } from "@/components/ui";
import { signInHref } from "@/lib/door";
import { clock, cx } from "@/lib/format";
import { webLink } from "@/lib/learn";
import { getI18n } from "@/lib/server";
import type { World } from "@/lib/types";

function Section({
  id,
  title,
  body,
  children,
}: {
  id?: string;
  title: string;
  body?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-line pt-8">
      <h2 className="text-2xl">{title}</h2>
      {body && <p className="mt-2 max-w-[62ch] text-muted">{body}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

export async function WorldPage({ world }: { world: World }) {
  const { t, locale, messages } = await getI18n();
  const env = world.environment;
  // the language a film or a page is in, by the name lessons give it; its code when they have none
  const tongues: Record<string, string> = messages.learn.language;
  const tongue = (code: string) => tongues[code] ?? code.toUpperCase();
  const taught = world.level === "taught";
  const next = world.next;
  const closed = !taught ? (world.level as "named" | "sourced" | "recorded") : null;
  const family = t(`family.${world.family}` as "family.clay");
  const risk = t(`risk.${world.risk}` as "risk.living");

  return (
    <EnvScope env={env}>
      {/* ---------------------------------------------------------------- door */}
      <EnvPanel env={env} strength={0.26} className="border-b border-line">
        <div className="wrap grid gap-10 py-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-end lg:py-14">
          <div>
            <div className="[&_a]:text-[#F5EFE4]/80 [&_nav]:text-[#F5EFE4]/60 [&_span[aria-current]]:text-[#F5EFE4]">
              <Crumbs
                label={t("nav.crumbs")}
                items={[
                  { href: "/crafts", label: t("nav.atlas") },
                  { href: `/crafts?family=${world.family}`, label: family },
                  { label: world.name },
                ]}
              />
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              <LevelMark level={world.level} label={t(`level.${world.level}`)} size={16} onDark />
              <span className="opacity-75">{risk}</span>
              {world.latitude != null && (
                <span className="inline-flex items-center gap-1 opacity-75">
                  <MapPin size={14} aria-hidden="true" />
                  {world.place}
                </span>
              )}
            </div>
            {locale !== "ar" && (
              <p className="display mt-5 text-3xl opacity-85">
                <span lang="ar" dir="rtl">
                  {world.native_name}
                </span>
              </p>
            )}
            <h1 className={cx("text-[clamp(2.3rem,5vw,4rem)]", locale === "ar" ? "mt-5" : "mt-1")}>{world.name}</h1>
            <p className="mt-4 max-w-[52ch] text-lg opacity-85">{world.summary}</p>
            <p className="mt-6 max-w-[52ch] border-s-2 ps-3 text-sm" style={{ borderColor: env.accent2 }}>
              <span className="block text-[0.7rem] font-semibold uppercase tracking-[0.16em] opacity-65">
                {t("world.workshop")}
              </span>
              <span className="font-semibold">{env.label}</span>
              <span className="opacity-75">: {env.bench}</span>
            </p>
            {world.programme_year && (
              <p className="mt-2 text-sm opacity-65">{t("atlas.since", { year: world.programme_year })}</p>
            )}
          </div>

          {/* what to do now */}
          <div className="cut cut-lg p-6" style={{ background: env.surface, color: env.ink }}>
            {taught && next && next.href ? (
              <>
                <p className="eyebrow" style={{ color: env.ink, opacity: 0.7 }}>
                  {t("world.next.title")}
                </p>
                <p className="mt-3 text-sm font-semibold" style={{ color: env.accent }}>
                  {next.reason === "continue_path"
                    ? t("world.next.continue_path", { position: next.position ?? 1, of: next.of ?? 1 })
                    : t(`world.next.${next.reason}` as "world.next.start_path")}
                  {next.path ? ` · ${next.path}` : ""}
                </p>
                <p className="display mt-1 text-2xl">{next.title}</p>
                <Link
                  href={next.href}
                  className="btn mt-5 w-full justify-center"
                  style={{ background: env.accent, borderColor: env.accent, color: "#fff" }}
                >
                  {next.type === "project"
                    ? t("world.startProject")
                    : next.reason === "start_path"
                      ? t("action.start")
                      : t("action.resume")}
                  <ArrowRight size={17} aria-hidden="true" className="rtl:rotate-180" />
                </Link>
                {!world.signed_in && (
                  <p className="mt-3 text-center text-xs opacity-70">
                    <Link href={signInHref(`/crafts/${world.slug}`)} className="underline underline-offset-4">
                      {t("world.signInTrack")}
                    </Link>
                  </p>
                )}
              </>
            ) : taught ? (
              <>
                <p className="display text-xl">{t("world.next.all_done")}</p>
                <p className="mt-2 text-sm opacity-80">{t("world.next.all_doneBody")}</p>
                <Link
                  href={`/contribute?craft=${world.slug}`}
                  className="btn mt-5 w-full justify-center"
                  style={{ background: env.accent, borderColor: env.accent, color: "#fff" }}
                >
                  {t("world.closed.record")}
                </Link>
              </>
            ) : (
              <>
                <p className="display text-xl">{t(`world.closed.${closed!}`)}</p>
                <p className="mt-2 text-sm opacity-80">{t(`world.closed.${closed!}Body`)}</p>
                <Link
                  href={`/contribute?craft=${world.slug}`}
                  className="btn mt-5 w-full justify-center"
                  style={{ background: env.accent, borderColor: env.accent, color: "#fff" }}
                >
                  <Mic size={17} aria-hidden="true" />
                  {t("world.closed.record")}
                </Link>
                <p className="mt-3 text-center text-xs">
                  <Link href={`/contact?about=${world.slug}`} className="underline underline-offset-4 opacity-75">
                    {t("world.closed.correct")}
                  </Link>
                </p>
              </>
            )}
          </div>
        </div>
      </EnvPanel>

      {/* --------------------------------------------------------------- cycle */}
      <section className="border-b border-line bg-card" aria-labelledby="cycle-title">
        <div className="wrap py-8">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h2 id="cycle-title" className="text-xl">
              {t("world.cycleTitle")}
            </h2>
            <p className="text-sm font-semibold text-[var(--env-text)]">
              {t("world.openSteps", { n: world.open_steps })}
            </p>
          </div>
          <p className="mt-1 max-w-[70ch] text-sm text-muted">{t("world.cycleBody")}</p>
          <ol className="mt-5 grid grid-cols-2 gap-px border border-line bg-[var(--line)] sm:grid-cols-5 lg:grid-cols-10">
            {world.cycle.map((c, i) => {
              const body = (
                <>
                  <span className="flex items-center justify-between">
                    <span className="text-xs font-bold tabular-nums text-muted">{String(i + 1).padStart(2, "0")}</span>
                    {c.open ? (
                      <span className="flex items-center gap-1 text-xs font-bold tabular-nums">
                        <Star size={12} className="text-[var(--env-accent)]" />
                        {c.step === "feedback" ? "" : c.count}
                      </span>
                    ) : (
                      <span className="text-[0.65rem] font-bold uppercase tracking-wider text-muted">
                        {t("world.missing")}
                      </span>
                    )}
                  </span>
                  <span className="mt-2 block text-[0.95rem] font-semibold leading-tight">
                    {t(`world.step.${c.step}`)}
                  </span>
                  <span className="mt-1 block text-xs leading-snug text-muted">
                    {c.open ? t(`world.has.${c.step}`) : t(`world.needs.${c.step}`)}
                  </span>
                </>
              );
              return (
                <li key={c.step} className={cx("min-h-28", c.open ? "bg-card" : "bg-bg")}>
                  {c.open && c.href ? (
                    <Link href={c.href} className="block h-full p-3 transition-colors hover:bg-[var(--raise)]">
                      {body}
                    </Link>
                  ) : (
                    <div className={cx("h-full p-3", !c.open && "opacity-70")}>{body}</div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <div className="wrap grid gap-x-14 gap-y-10 py-12 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-12 [&>section:first-child]:border-t-0 [&>section:first-child]:pt-0">
          {world.paths.length > 0 && (
            <Section id="paths" title={t("world.paths")} body={t("world.pathsBody")}>
              <div className="space-y-8">
                {world.paths.map((path) => (
                  <article key={path.slug}>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                      <h3 className="text-xl">{path.title}</h3>
                      <p className="text-sm text-muted">
                        {t(`difficulty.${path.difficulty}` as "difficulty.beginner")} ·{" "}
                        {t("unit.min", { n: path.minutes })}
                      </p>
                    </div>
                    <p className="mt-1 text-muted">{path.description}</p>
                    {world.signed_in && (
                      <div className="mt-3 flex items-center gap-3">
                        <Meter
                          value={(path.done / Math.max(path.items.length, 1)) * 100}
                          label={path.title}
                          className="max-w-56"
                        />
                        <span className="text-xs text-muted">
                          {t("world.pathProgress", { done: path.done, total: path.items.length })}
                        </span>
                      </div>
                    )}
                    <div className="mt-4">
                      <PathSteps items={path.items} t={t} />
                    </div>
                  </article>
                ))}
              </div>
            </Section>
          )}

          {world.courses.length > 0 && (
            <Section id="lessons" title={t("world.lessons")} body={t("world.lessonsBody")}>
              <div className="grid gap-4">
                {world.courses.map((course) => (
                  <article key={course.slug} className="panel p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-xl">
                          <Link href={`/courses/${course.slug}`} className="hover:underline">
                            {course.title}
                          </Link>
                        </h3>
                        <p className="mt-1 text-muted">{course.description}</p>
                        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                          <span>{t(`difficulty.${course.difficulty}` as "difficulty.beginner")}</span>
                          <span>{t("unit.lessons", { n: course.lesson_count })}</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock size={14} aria-hidden="true" />
                            {t("unit.min", { n: course.minutes })}
                          </span>
                          {course.figures > 0 && <span>{t("unit.figures", { n: course.figures })}</span>}
                          <span className="uppercase tracking-wider">{course.languages.join(" · ")}</span>
                        </p>
                      </div>
                      <Link href={course.resume ?? `/courses/${course.slug}`} className="btn btn-env">
                        {course.done > 0 ? t("world.resumeCourse") : t("world.startCourse")}
                        <ArrowRight size={17} aria-hidden="true" className="rtl:rotate-180" />
                      </Link>
                    </div>
                    {world.signed_in && (
                      <div className="mt-4 flex items-center gap-3">
                        <Meter value={(course.done / Math.max(course.lesson_count, 1)) * 100} label={course.title} />
                        <span className="shrink-0 text-xs text-muted">
                          {t("world.courseProgress", { done: course.done, total: course.lesson_count })}
                        </span>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </Section>
          )}

          {world.workshops.map((shop, i) => (
            // the page's own links point at #studio: the first bench answers, the others are named
            <Section
              key={shop.slug}
              id={i === 0 ? "studio" : `studio-${shop.slug}`}
              title={shop.title}
              body={shop.description}
            >
              <p className="border-s-2 border-[var(--warn)] ps-3 text-sm">
                <span className="font-semibold">{t("world.studioCannot")}.</span>{" "}
                <span className="text-muted">{shop.limitation}</span>
              </p>
              <ul className="mt-5 divide-y divide-[var(--line)] border-y border-line">
                {shop.challenges.map((ch) => (
                  <li key={ch.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                    <span
                      className={cx(
                        "grid h-8 w-8 shrink-0 place-items-center",
                        ch.passed ? "bg-[var(--env-accent)] text-white" : "border border-line text-muted",
                      )}
                    >
                      {ch.passed ? (
                        <Check size={16} aria-label={t("world.passed")} />
                      ) : (
                        <Hammer size={15} aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1 basis-64">
                      <p className="font-semibold">
                        <Link href={`/workshops/${shop.slug}?challenge=${ch.id}`} className="hover:underline">
                          {ch.title}
                        </Link>
                      </p>
                      <p className="text-sm text-muted">{ch.story}</p>
                      {ch.lesson && (
                        <p className="mt-1 text-xs text-muted">
                          <Link
                            href={ch.lesson.href}
                            className="underline underline-offset-4 hover:text-[var(--env-text)]"
                          >
                            {t("world.taughtIn", { lesson: ch.lesson.title })}
                          </Link>
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-0.5 text-xs text-muted">
                      <span className="chip">{t(`difficulty.${ch.level}` as "difficulty.beginner")}</span>
                      <span>{ch.minutes > 0 ? t("unit.min", { n: ch.minutes }) : ""}</span>
                      {ch.best_score != null && (
                        <span className="font-semibold text-fg">{t("world.best", { n: ch.best_score })}</span>
                      )}
                      {ch.attempts > 0 && <span>{t("unit.attempts", { n: ch.attempts })}</span>}
                    </div>
                  </li>
                ))}
              </ul>
              <Link href={`/workshops/${shop.slug}`} className="btn mt-5">
                {t("world.openStudio")}
                <ArrowRight size={17} aria-hidden="true" className="rtl:rotate-180" />
              </Link>
            </Section>
          ))}

          {world.projects.length > 0 && (
            <Section id="projects" title={t("world.projects")} body={t("world.projectsBody")}>
              <div className="space-y-6">
                {world.projects.map((project) => (
                  <article key={project.slug} className="panel">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line p-5">
                      <div className="min-w-0 flex-1 basis-72">
                        <p className="flex items-center gap-2 text-sm text-muted">
                          <Package size={15} aria-hidden="true" />
                          {t(`difficulty.${project.difficulty}` as "difficulty.beginner")} ·{" "}
                          {t("unit.min", { n: project.minutes })}
                        </p>
                        <h3 className="mt-1 text-2xl">{project.title}</h3>
                        <p className="mt-2 text-muted">{project.brief}</p>
                      </div>
                      <div className="flex flex-col items-stretch gap-2">
                        <Link href={project.href} className="btn btn-env">
                          {t("world.startProject")}
                          <ArrowRight size={17} aria-hidden="true" className="rtl:rotate-180" />
                        </Link>
                        {project.passed && (
                          <p className="flex items-center justify-center gap-1 text-xs font-semibold text-[var(--env-text)]">
                            <Check size={14} aria-hidden="true" />
                            {t("world.projectKept")}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="grid gap-px bg-[var(--line)] md:grid-cols-2">
                      <div className="bg-card p-5">
                        <h4 className="eyebrow">{t("world.objectives")}</h4>
                        <ul className="mt-3 space-y-2 text-[0.95rem]">
                          {project.objectives.map((o) => (
                            <li key={o} className="flex gap-2">
                              <Star size={10} className="mt-1.5 shrink-0 text-[var(--env-accent)]" />
                              {o}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="bg-card p-5">
                        <h4 className="eyebrow">{t("world.materials")}</h4>
                        <ul className="mt-3 space-y-2 text-[0.95rem]">
                          {project.materials.map((o) => (
                            <li key={o} className="flex gap-2">
                              <span className="mt-2 h-1.5 w-1.5 shrink-0 bg-[var(--env-accent2)]" />
                              {o}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    {project.prerequisites.length > 0 && (
                      <div className="border-t border-line p-5">
                        <h4 className="eyebrow">{t("world.before")}</h4>
                        <div className="mt-3">
                          <PathSteps items={project.prerequisites} t={t} />
                        </div>
                      </div>
                    )}
                    <p className="border-t border-line p-5 text-sm">
                      <span className="font-semibold">{t("world.result")}.</span>{" "}
                      <span className="text-muted">{project.result}</span>{" "}
                      <span className="text-muted">{t("world.checked", { n: project.steps })}.</span>
                    </p>
                  </article>
                ))}
              </div>
            </Section>
          )}

          <Section
            id="watch"
            title={t("world.recordings")}
            body={world.recordings.length ? t("world.recordingsBody") : undefined}
          >
            {world.recordings.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-4 border border-dashed border-line p-5">
                <p className="text-muted">{t("world.noRecording")}</p>
                <Link href={`/contribute?craft=${world.slug}`} className="btn btn-sm">
                  <Mic size={15} aria-hidden="true" />
                  {t("world.closed.record")}
                </Link>
              </div>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2">
                {world.recordings.map((r) => (
                  <li key={r.id} className="panel p-4">
                    <p className="font-semibold">
                      <bdi>{r.title}</bdi>
                    </p>
                    <p className="flex flex-wrap gap-x-4 text-sm text-muted">
                      {r.creator && <bdi>{r.creator}</bdi>}
                      {r.duration_seconds > 0 && <span>{clock(r.duration_seconds)}</span>}
                      <span>{tongue(r.language)}</span>
                      {r.license && <bdi>{r.license}</bdi>}
                    </p>
                    {r.is_fixture && (
                      <p className="mt-2 border-s-2 border-[var(--warn)] ps-2 text-xs">{t("world.fixture")}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {world.links.length > 0 && (
              <div className="mt-8">
                <h3 className="text-lg">{t("world.elsewhere")}</h3>
                <p className="mt-1 max-w-[62ch] text-muted">{t("world.elsewhereBody")}</p>
                <ul className="mt-4 divide-y divide-line border-y border-line">
                  {world.links.map((link) => {
                    const Icon = link.kind === "youtube" ? Film : FileText;
                    const href = webLink(link.url);
                    return (
                      <li key={link.id} className="flex gap-3 py-3">
                        <Icon size={18} aria-hidden="true" className="mt-1 shrink-0 text-[var(--env-text)]" />
                        <div className="min-w-0">
                          {href ? (
                            <a href={href} target="_blank" rel="noopener noreferrer" className="link">
                              <bdi>{link.title}</bdi>
                              <ExternalLink size={13} aria-hidden="true" className="ms-1.5 shrink-0" />
                              <span className="sr-only"> ({t("learn.source.newTab")})</span>
                            </a>
                          ) : (
                            <p className="font-semibold">
                              <bdi>{link.title}</bdi>
                            </p>
                          )}
                          <p className="flex flex-wrap gap-x-4 text-sm text-muted">
                            {link.creator && <bdi>{link.creator}</bdi>}
                            <span>
                              {link.kind === "youtube"
                                ? t("learn.source.kind.youtube")
                                : t("learn.source.kind.document")}
                            </span>
                            <span>{tongue(link.language)}</span>
                            {link.license && <bdi>{link.license}</bdi>}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </Section>

          <Section id="story" title={t("world.story")} body={world.facts.length ? t("world.storyBody") : undefined}>
            {world.facts.length === 0 ? (
              <p className="text-muted">{t("world.noFacts")}</p>
            ) : (
              <ul className="space-y-3">
                {world.facts.map((fact) => (
                  <li key={fact.text} className="flex gap-3 text-lg">
                    <Star size={12} className="mt-2.5 shrink-0 text-[var(--env-accent2)]" />
                    <span>
                      {fact.text}
                      {fact.source != null && world.sources[fact.source] && (
                        <sup className="ms-1 text-xs font-semibold">
                          <a
                            href={`#source-${fact.source + 1}`}
                            className="text-[var(--env-text)] underline-offset-2 hover:underline"
                          >
                            [{fact.source + 1}]
                          </a>
                        </sup>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {world.open_questions.length > 0 && (
              <div className="mt-8 border border-dashed border-line p-5">
                <h3 className="text-lg">{t("world.questions")}</h3>
                <ul className="mt-3 space-y-2">
                  {world.open_questions.map((q) => (
                    <li key={q} className="flex gap-2">
                      <span className="font-bold text-[var(--env-text)]">?</span>
                      {q}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {world.sources.length > 0 && (
              <div className="mt-8">
                <h3 className="eyebrow">{t("world.sources")}</h3>
                <ol className="mt-3 space-y-1.5 text-sm">
                  {world.sources.map((source, i) => (
                    <li key={source.url} id={`source-${i + 1}`} className="flex gap-2 scroll-mt-24">
                      <span className="font-semibold tabular-nums">[{i + 1}]</span>
                      <span>
                        <a
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline underline-offset-4 hover:text-[var(--env-text)]"
                        >
                          {source.title}
                        </a>{" "}
                        <span className="text-muted">
                          · {source.publisher}
                          {source.date ? `, ${source.date}` : ""}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </Section>

          {taught && (
            <WorldMap
              world={world}
              title={t("world.mapTitle")}
              body={t("world.mapBody")}
              labels={{ lessons: t("world.lessons"), exercises: t("world.studio"), projects: t("world.projects") }}
            />
          )}

          <Section
            id="mentor"
            title={t("world.mentor")}
            body={world.mentor.open ? t("world.mentorBody", { n: world.mentor.passages }) : t("world.mentorClosed")}
          >
            {world.mentor.open && (
              <>
                <AskSources compact craft={world.slug} placeholder={t("ask.scoped")} />
                <Link
                  href={`/tutor?craft=${world.slug}`}
                  className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-[var(--env-text)] underline-offset-4 hover:underline"
                >
                  {t("world.mentorFull")}
                  <ArrowRight size={14} aria-hidden="true" className="rtl:rotate-180" />
                </Link>
              </>
            )}
          </Section>
        </div>

        {/* ------------------------------------------------------------- aside */}
        <aside className="space-y-8 lg:sticky lg:top-20 lg:self-start">
          {(world.tools.length > 0 || world.materials.length > 0) && (
            <div>
              {world.tools.length > 0 && (
                <>
                  <h2 className="eyebrow">{t("world.tools")}</h2>
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {world.tools.map((x) => (
                      <li key={x.id} className="chip">
                        {x.name}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {world.materials.length > 0 && (
                <>
                  <h2 className="eyebrow mt-6">{t("world.matter")}</h2>
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {world.materials.map((x) => (
                      <li key={x.id} className="chip">
                        {x.name}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
          {world.skills.length > 0 && (
            <div id="skills" className="scroll-mt-24">
              <h2 className="eyebrow">{t("world.skills")}</h2>
              <p className="mt-2 text-sm text-muted">{t("world.skillsBody")}</p>
              <ul className="mt-4 space-y-3">
                {world.skills.map((skill) => (
                  <li key={skill.id}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-semibold">{skill.name}</span>
                      <span className="shrink-0 text-xs text-muted">
                        {skill.state
                          ? t(`world.skillState.${skill.state}`)
                          : t(`difficulty.${skill.difficulty}` as "difficulty.beginner")}
                      </span>
                    </div>
                    {skill.mastery != null && (
                      <Meter value={skill.mastery * 100} label={skill.name} className="mt-1.5" />
                    )}
                    {skill.exercises != null && skill.exercises > 0 && (
                      <p className="mt-1 text-xs text-muted">
                        {t("world.proven", { proven: skill.proven ?? 0, exercises: skill.exercises })}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
              {!world.signed_in && (
                <p className="mt-4 text-sm">
                  <Link
                    href={signInHref(`/crafts/${world.slug}`)}
                    className="font-semibold text-[var(--env-text)] underline underline-offset-4"
                  >
                    {t("world.signInTrack")}
                  </Link>
                </p>
              )}
            </div>
          )}
          {world.safety_notice && (
            <div className="border-s-4 border-[var(--warn)] bg-card p-4">
              <p className="flex items-center gap-2 font-semibold">
                <ShieldAlert size={17} aria-hidden="true" className="text-[var(--warn)]" />
                {t("world.safety")}
              </p>
              <p className="mt-1 text-sm text-muted">{world.safety_notice}</p>
            </div>
          )}
        </aside>
      </div>

      {/* ------------------------------------------------------------ family */}
      {world.siblings.length > 0 && (
        <section className="border-t border-line bg-card py-12">
          <div className="wrap">
            <h2 className="text-2xl">
              {t("world.siblings")}: {family}
            </h2>
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {world.siblings.slice(0, 3).map((craft) => (
                <WorldCard
                  key={craft.slug}
                  craft={craft}
                  level={t(`level.${craft.level}`)}
                  enter={t("landing.worlds.enter")}
                  compact
                />
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="wrap py-12">
        <div
          className="cut cut-lg flex flex-col items-start gap-5 p-8 text-[#F5EFE4] md:flex-row md:items-center md:justify-between"
          style={{ background: env.deep }}
        >
          <div className="max-w-xl">
            <h2 className="text-2xl">{t("world.help")}</h2>
            <p className="mt-2 opacity-80">{t("world.helpBody")}</p>
          </div>
          <Link href={`/contribute?craft=${world.slug}`} className="btn btn-gold">
            <Mic size={17} aria-hidden="true" />
            {t("world.closed.record")}
          </Link>
        </div>
      </section>
    </EnvScope>
  );
}

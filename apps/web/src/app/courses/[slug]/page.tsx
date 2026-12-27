import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Check,
  Clock,
  Film,
  FlaskConical,
  Hammer,
  Hand,
  ListChecks,
  Mic,
  ScrollText,
  ShieldAlert,
} from "lucide-react";
import { SaveButton } from "@/components/learn/SaveButton";
import { SourceList } from "@/components/learn/SourceList";
import { StartButton } from "@/components/learn/StartButton";
import { Offline } from "@/components/Offline";
import { Crumbs, EnvPanel, EnvScope, Meter } from "@/components/ui";
import { Words } from "@/i18n/Words";
import { signInHref } from "@/lib/door";
import { cx } from "@/lib/format";
import { Said, TongueScope } from "@/components/learn/tongue";
import { HOUSE, lessonHref, originOf, resume, type CourseDetail } from "@/lib/learn";
import { getI18n, serverRead, serverUser } from "@/lib/server";

type Props = { params: Promise<{ slug: string }> };

const ORIGIN = { editorial: ScrollText, recording: Mic, sample: FlaskConical } as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { data } = await serverRead<CourseDetail>(`/courses/${encodeURIComponent(slug)}`);
  return data ? { title: data.title, description: data.description } : {};
}

export default async function CoursePage({ params }: Props) {
  const { slug } = await params;
  const [{ t }, { data: course, status }, user] = await Promise.all([
    getI18n(),
    serverRead<CourseDetail>(`/courses/${encodeURIComponent(slug)}`, { asUser: true }),
    serverUser(),
  ]);
  if (status === 404) notFound();
  if (!course) return <Offline />;

  const env = course.craft?.environment ?? HOUSE;
  const lessons = course.modules.flatMap((module) => module.lessons);
  const done = new Set(course.progress?.completed_lessons ?? []);
  const target = resume(lessons, course.progress);
  const here = target?.state === "continue" ? target.slug : null;
  const origin = originOf(course);
  const Origin = ORIGIN[origin];
  const back = `/courses/${course.slug}`;

  return (
    <Words of={["learn"]}>
      <TongueScope language={course.served_language}>
        <EnvScope env={env}>
          {/* ------------------------------------------------------------ the door */}
          <EnvPanel env={env} strength={0.26} className="border-b border-line">
            <div className="wrap grid gap-10 py-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-end lg:py-14">
              <div>
                <div className="[&_a]:text-[#F5EFE4]/80 [&_nav]:text-[#F5EFE4]/60 [&_span[aria-current]]:text-[#F5EFE4]">
                  <Crumbs
                    label={t("nav.crumbs")}
                    items={[{ href: "/courses", label: t("nav.courses") }, { label: course.title }]}
                  />
                </div>
                {course.craft && (
                  <p className="mt-8 text-sm">
                    <span className="opacity-70">{t("learn.course.partOf")} </span>
                    <Link
                      href={`/crafts/${course.craft.slug}`}
                      className="font-semibold underline decoration-[#F5EFE4]/40 underline-offset-4 hover:decoration-[#F5EFE4]"
                    >
                      {course.craft.name}
                    </Link>
                  </p>
                )}
                <h1 className={cx("text-[clamp(2.2rem,4.6vw,3.6rem)]", course.craft ? "mt-2" : "mt-8")}>
                  <Said>{course.title}</Said>
                </h1>
                <p className="mt-4 max-w-[56ch] text-lg opacity-85">
                  <Said>{course.description}</Said>
                </p>
                <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
                  <li className="font-semibold">{t(`difficulty.${course.difficulty}` as "difficulty.beginner")}</li>
                  <li className="opacity-80">{t("unit.lessons", { n: course.lesson_count })}</li>
                  <li className="inline-flex items-center gap-1.5 opacity-80">
                    <Clock size={14} aria-hidden="true" />
                    {t("unit.min", { n: course.minutes })}
                  </li>
                  <li className="uppercase tracking-wider opacity-80">{course.languages.join(" · ")}</li>
                </ul>
                <p
                  className="mt-6 flex max-w-[60ch] gap-3 border-s-2 ps-3 text-sm"
                  style={{ borderColor: env.accent2 }}
                >
                  <Origin size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                  <span>
                    <span className="block font-semibold">{t(`learn.origin.${origin}`)}</span>
                    <span className="opacity-80">{t(`learn.originHelp.${origin}`)}</span>
                  </span>
                </p>
              </div>

              {/* what to do now */}
              <div className="cut cut-lg p-6" style={{ background: env.surface, color: env.ink }}>
                {course.progress ? (
                  <div className="mb-5">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-sm font-semibold">
                        {course.progress.completed
                          ? t("learn.card.finished")
                          : t("learn.card.done", { done: done.size, total: lessons.length })}
                      </p>
                      <p className="display text-2xl tabular-nums">
                        <bdi>{Math.round(course.progress.percent)}%</bdi>
                      </p>
                    </div>
                    <Meter value={course.progress.percent} label={course.title} className="mt-2" />
                  </div>
                ) : (
                  lessons[0] && (
                    <div className="mb-5">
                      <p className="eyebrow" style={{ color: env.ink, opacity: 0.7 }}>
                        {t("learn.lesson.position", { a: 1, b: lessons.length })}
                      </p>
                      <p className="display mt-2 text-2xl">
                        <Said>{lessons[0].title}</Said>
                      </p>
                    </div>
                  )
                )}
                {target && (
                  <StartButton
                    course={course.slug}
                    lesson={target.slug}
                    enrol={Boolean(user) && !course.progress}
                    label={t(
                      target.state === "continue"
                        ? "learn.card.resume"
                        : target.state === "again"
                          ? "learn.card.again"
                          : "learn.card.start",
                    )}
                  />
                )}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <SaveButton kind="course" id={course.slug} initial={course.bookmarked} back={back} />
                  <span className="text-xs opacity-70">{t("learn.course.version", { n: course.version })}</span>
                </div>
                {!user && (
                  <p
                    className="mt-4 border-t pt-4 text-sm"
                    style={{ borderColor: "color-mix(in srgb, currentColor 18%, transparent)" }}
                  >
                    <Link href={signInHref(back)} className="font-semibold underline underline-offset-4">
                      {t("learn.course.signInKeep")}
                    </Link>
                    <span className="mt-1 block opacity-75">{t("learn.course.signInKeepBody")}</span>
                  </p>
                )}
              </div>
            </div>
          </EnvPanel>

          {/* ---------------------------------------------------------- the lessons */}
          <div className="wrap grid gap-x-14 gap-y-12 py-12 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:py-16">
            <section aria-labelledby="lessons-title">
              <h2 id="lessons-title" className="text-2xl">
                {t("learn.course.lessons")}
              </h2>
              {course.modules.map((module) => {
                const first = lessons.indexOf(module.lessons[0]);
                return (
                  <div key={module.id} className="mt-5">
                    {course.modules.length > 1 && (
                      <h3 className="eyebrow mb-1">
                        <Said>{module.title}</Said>
                      </h3>
                    )}
                    <ol className="border-b border-line">
                      {module.lessons.map((lesson, i) => {
                        const finished = done.has(lesson.id);
                        const current = here === lesson.slug;
                        return (
                          <li key={lesson.id} className="border-t border-line">
                            <Link
                              href={lessonHref(course.slug, lesson.slug)}
                              className="group grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 py-5 sm:grid-cols-[auto_minmax(0,1fr)_auto]"
                            >
                              <span
                                className={cx(
                                  "cut grid h-10 w-10 place-items-center text-base font-semibold tabular-nums",
                                  finished && "bg-[var(--env-accent)] text-white",
                                )}
                                style={
                                  finished
                                    ? undefined
                                    : {
                                        background: `color-mix(in srgb, var(--env-accent) ${current ? 30 : 12}%, transparent)`,
                                      }
                                }
                              >
                                {finished ? <Check size={18} aria-hidden="true" /> : first + i + 1}
                              </span>
                              <span className="min-w-0">
                                <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                                  <span className="display text-xl underline-offset-4 group-hover:underline">
                                    <Said>{lesson.title}</Said>
                                  </span>
                                  {finished && (
                                    <span className="text-sm font-semibold text-[var(--env-text)]">
                                      {t("learn.course.done")}
                                    </span>
                                  )}
                                  {current && !finished && (
                                    <span className="text-sm font-semibold text-[var(--env-text)]">
                                      {t("learn.course.here")}
                                    </span>
                                  )}
                                </span>
                                <span className="mt-1 block text-muted">
                                  <Said>{lesson.summary}</Said>
                                </span>
                                <span className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                                  {lesson.has_video && (
                                    <span className="inline-flex items-center gap-1.5">
                                      <Film size={14} aria-hidden="true" />
                                      {t("learn.course.tagVideo")}
                                    </span>
                                  )}
                                  {lesson.figure && (
                                    <span className="inline-flex items-center gap-1.5">
                                      <Hand size={14} aria-hidden="true" />
                                      {t("learn.course.tagFigure")}
                                    </span>
                                  )}
                                  {lesson.workshop && (
                                    <span className="inline-flex items-center gap-1.5">
                                      <Hammer size={14} aria-hidden="true" />
                                      {t("learn.course.tagBench")}
                                    </span>
                                  )}
                                  {lesson.has_quiz && (
                                    <span className="inline-flex items-center gap-1.5">
                                      <ListChecks size={14} aria-hidden="true" />
                                      {t("learn.course.tagQuiz")}
                                    </span>
                                  )}
                                </span>
                              </span>
                              <span className="col-start-2 mt-2 inline-flex items-center gap-1.5 text-sm text-muted sm:col-start-3 sm:mt-1.5">
                                <Clock size={14} aria-hidden="true" />
                                {t("unit.min", { n: lesson.minutes })}
                                <ArrowRight
                                  size={16}
                                  aria-hidden="true"
                                  className="ms-2 hidden text-[var(--env-text)] opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 sm:block rtl:rotate-180"
                                />
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                );
              })}
            </section>

            <aside className="space-y-10">
              {course.objectives.length > 0 && (
                <section aria-labelledby="objectives-title">
                  <h2 id="objectives-title" className="text-xl">
                    {t("learn.course.objectives")}
                  </h2>
                  <ul className="mt-4 space-y-2.5">
                    {course.objectives.map((objective) => (
                      <li key={objective} className="flex gap-3">
                        <Check size={18} aria-hidden="true" className="mt-1 shrink-0 text-[var(--env-text)]" />
                        <span>
                          <Said>{objective}</Said>
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {course.safety_notice && (
                <section
                  aria-labelledby="safety-title"
                  className="panel p-5"
                  style={{ borderInlineStartWidth: 4, borderInlineStartColor: "var(--warn)" }}
                >
                  <h2 id="safety-title" className="flex items-center gap-2 text-base">
                    <ShieldAlert size={18} aria-hidden="true" />
                    {t("learn.course.safety")}
                  </h2>
                  <p className="mt-2 text-[0.95rem]">{course.safety_notice}</p>
                </section>
              )}

              {course.workshop_slug && (
                <section aria-labelledby="bench-title" className="panel p-5">
                  <h2 id="bench-title" className="flex items-center gap-2 text-base">
                    <Hammer size={18} aria-hidden="true" />
                    {t("learn.course.bench")}
                  </h2>
                  <p className="mt-2 text-[0.95rem] text-muted">{t("learn.course.benchBody")}</p>
                  <Link href={`/workshops/${course.workshop_slug}`} className="btn btn-ghost btn-sm mt-4">
                    {t("learn.course.openBench")}
                    <ArrowRight size={15} aria-hidden="true" className="rtl:rotate-180" />
                  </Link>
                </section>
              )}

              <p className="border-t border-line pt-5 text-sm text-muted">{t("learn.course.notProof")}</p>
            </aside>
          </div>

          {/* ---------------------------------------------------------- the sources */}
          <section aria-labelledby="sources-title" className="border-t border-line">
            <div className="wrap pb-6 pt-12">
              <h2 id="sources-title" className="text-2xl">
                {t("learn.course.sources")}
              </h2>
              <p className="mt-2 max-w-[70ch] text-muted">{t(`learn.originHelp.${origin}`)}</p>
              <div className="mt-6">
                <SourceList sources={course.sources} />
              </div>
            </div>
          </section>
        </EnvScope>
      </TongueScope>
    </Words>
  );
}

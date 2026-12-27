import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Hammer } from "lucide-react";
import { BenchDrawing } from "@/components/BenchDrawing";
import { LessonDrawing } from "@/components/learn/LessonDrawing";
import { SaveButton } from "@/components/learn/SaveButton";
import { SourceList } from "@/components/learn/SourceList";
import { StartButton } from "@/components/learn/StartButton";
import { Said, TongueScope } from "@/components/learn/tongue";
import { Offline } from "@/components/Offline";
import { StarMark } from "@/components/space/StarMark";
import { Crumbs, EnvPanel, EnvScope } from "@/components/ui";
import { Words } from "@/i18n/Words";
import { signInHref } from "@/lib/door";
import { capital, cx, listOf } from "@/lib/format";
import { HOUSE, lessonHref, originOf, resume, type CourseDetail } from "@/lib/learn";
import { getI18n, serverApi, serverRead, serverUser } from "@/lib/server";
import type { OpenWorkshop } from "@/lib/types";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { data } = await serverRead<CourseDetail>(`/courses/${encodeURIComponent(slug)}`);
  return data ? { title: data.title, description: data.description } : {};
}

export default async function CoursePage({ params }: Props) {
  const { slug } = await params;
  const [{ t, locale, messages }, { data: course, status }, shops, user] = await Promise.all([
    getI18n(),
    serverRead<CourseDetail>(`/courses/${encodeURIComponent(slug)}`, { asUser: true }),
    serverApi<OpenWorkshop[]>("/workshops", { asUser: true }),
    serverUser(),
  ]);
  if (status === 404) notFound();
  if (!course) return <Offline />;

  const env = course.craft?.environment ?? HOUSE;
  const lessons = course.modules.flatMap((module) => module.lessons);
  const done = new Set(course.progress?.completed_lessons);
  const target = resume(lessons, course.progress);
  const here = target?.state === "continue" ? target.slug : null;
  const origin = originOf(course);
  const back = `/courses/${course.slug}`;
  const bench = shops?.find((shop) => shop.slug === course.workshop_slug);
  const exercises = new Map(
    shops?.flatMap((shop) => shop.challenges.map((exercise) => [`${shop.slug}/${exercise.id}`, exercise] as const)),
  );
  const tongues: Record<string, string> = messages.tongue;
  const state = (lesson: { id: string; slug: string }) =>
    done.has(lesson.id) ? "laid" : lesson.slug === here ? "begun" : "pencil";
  // the title of a lesson stands one level lower when the course is divided in parts
  const parts = course.modules.length > 1;
  const LessonTitle = parts ? "h4" : "h3";

  return (
    <Words of={["learn"]}>
      <TongueScope language={course.served_language}>
        <EnvScope env={env}>
          {/* ------------------------------------------------------------ the door */}
          <EnvPanel env={env} strength={0.28}>
            <div className="wrap pb-12 pt-8 lg:pb-16">
              <div className="[&_a]:text-ivory/80 [&_nav]:text-ivory/60 [&_span[aria-current]]:text-ivory">
                <Crumbs
                  label={t("nav.crumbs")}
                  items={[{ href: "/courses", label: t("nav.courses") }, { label: course.title }]}
                />
              </div>
              <div
                className={cx(
                  "mt-8 grid gap-x-14 gap-y-10",
                  bench && "md:grid-cols-[minmax(0,1fr)_minmax(0,17rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)]",
                )}
              >
                <div className="self-center">
                  {course.craft && (
                    <p className="text-sm">
                      <Link href={`/crafts/${course.craft.slug}`} className="link link-quiet text-ivory/85">
                        {course.craft.name}
                      </Link>
                    </p>
                  )}
                  <h1 className="mt-1 text-[clamp(2.3rem,4.8vw,3.75rem)]">
                    <Said>{course.title}</Said>
                  </h1>
                  <p className="mt-4 max-w-[54ch] text-lg text-ivory/90">
                    <Said>{course.description}</Said>
                  </p>
                  <ul className="mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm text-ivory/85">
                    <li>{t(`difficulty.${course.difficulty}` as "difficulty.beginner")}</li>
                    <li>{t("unit.lessons", { n: course.lesson_count })}</li>
                    <li>{t("unit.min", { n: course.minutes })}</li>
                    <li>
                      {capital(
                        listOf(
                          course.languages.map((code) => tongues[code] ?? code),
                          locale,
                        ),
                      )}
                    </li>
                    <li>
                      <a href="#sources" className="link link-quiet">
                        {t(`learn.origin.${origin}`)}
                      </a>
                    </li>
                  </ul>

                  {course.progress && (
                    <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2">
                      <span className="flex gap-1.5">
                        {lessons.map((lesson) => (
                          <StarMark key={lesson.id} state={state(lesson)} size={28} />
                        ))}
                      </span>
                      <span className="text-sm">
                        {course.progress.completed
                          ? t("learn.card.finished")
                          : t("learn.card.done", { done: done.size, total: lessons.length })}
                      </span>
                    </div>
                  )}
                  <div className="mt-7 flex flex-wrap items-center gap-3">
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
                    <SaveButton kind="course" id={course.slug} initial={course.bookmarked} back={back} />
                  </div>
                  {!user && (
                    <p className="mt-5 max-w-[56ch] text-sm text-ivory/80">
                      {t("learn.course.signInKeepBody")}{" "}
                      <Link href={signInHref(back)} className="font-semibold text-ivory underline underline-offset-4">
                        {t("learn.course.signInKeep")}
                      </Link>
                    </p>
                  )}
                </div>

                {bench && (
                  <figure className="hidden self-center md:block">
                    <BenchDrawing kind={bench.kind} env={env} className="h-auto w-full" />
                    <figcaption className="mt-6 text-center text-sm">
                      <Link href={`/workshops/${bench.slug}`} className="link">
                        {t("learn.course.openBench")}
                      </Link>
                    </figcaption>
                  </figure>
                )}
              </div>
            </div>
          </EnvPanel>

          <div className="wrap">
            {/* -------------------------------------------------------- what for */}
            {course.objectives.length > 0 && (
              <section
                aria-labelledby="objectives-title"
                className="grid gap-x-14 gap-y-6 pt-12 md:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] lg:pt-16"
              >
                <h2 id="objectives-title" className="text-2xl">
                  {t("learn.course.objectives")}
                </h2>
                <ul className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
                  {course.objectives.map((objective) => (
                    <li key={objective} className="border-t-2 border-env pt-3">
                      <Said>{objective}</Said>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* ------------------------------------------------------ the lessons */}
            <section aria-labelledby="lessons-title" className="pt-14 lg:pt-20">
              <h2 id="lessons-title" className="text-3xl">
                {t("learn.course.lessons")}
              </h2>
              {course.modules.map((module) => (
                <div key={module.id}>
                  {parts && (
                    <h3 className="mt-8 text-xl">
                      <Said>{module.title}</Said>
                    </h3>
                  )}
                  <ol className="starline starline-lessons mt-4">
                    {module.lessons.map((lesson) => {
                      const mark = state(lesson);
                      const { workshop } = lesson;
                      const exercise = workshop && exercises.get(`${workshop.slug}/${workshop.challenge}`);
                      return (
                        <li key={lesson.id} className="starline-step opened">
                          <StarMark state={mark} />
                          <div className="min-w-0 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,17rem)] lg:gap-x-10">
                            <div>
                              <LessonTitle className="display text-xl sm:text-2xl">
                                <Link
                                  href={lessonHref(course.slug, lesson.slug)}
                                  className="opens underline-offset-4 hover:underline"
                                >
                                  <Said>{lesson.title}</Said>
                                </Link>
                              </LessonTitle>
                              <p className="mt-1.5 max-w-[56ch] text-muted">
                                <Said>{lesson.summary}</Said>
                              </p>
                              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                                {mark === "laid" && (
                                  <span className="font-semibold text-envtext">{t("learn.course.done")}</span>
                                )}
                                {mark === "begun" && (
                                  <span className="font-semibold text-envtext">{t("learn.course.here")}</span>
                                )}
                                <span>{t("unit.min", { n: lesson.minutes })}</span>
                                {lesson.has_video && <span>{t("learn.course.tagVideo")}</span>}
                                {lesson.figure && <span>{t("learn.course.tagFigure")}</span>}
                                {lesson.has_quiz && <span>{t("learn.course.tagQuiz")}</span>}
                              </p>
                            </div>
                            {workshop && (
                              <div className="mt-3 flex flex-wrap items-baseline gap-x-3 text-sm lg:mt-1 lg:block lg:border-s lg:border-line lg:ps-6">
                                <p className="inline-flex items-center gap-1.5 text-muted">
                                  <Hammer size={14} aria-hidden="true" />
                                  {t("learn.block.bench")}
                                </p>
                                <p>
                                  {/* above the link of the lesson, which covers the whole row */}
                                  <Link
                                    href={`/workshops/${workshop.slug}?challenge=${encodeURIComponent(workshop.challenge)}`}
                                    className="link relative z-[1] lg:text-base"
                                  >
                                    {exercise ? exercise.title : t("learn.block.openExercise")}
                                  </Link>
                                </p>
                                {exercise?.passed ? (
                                  <p className="font-semibold text-envtext">{t("world.passed")}</p>
                                ) : (
                                  exercise &&
                                  exercise.minutes > 0 && (
                                    <p className="text-muted">{t("unit.min", { n: exercise.minutes })}</p>
                                  )
                                )}
                              </div>
                            )}
                          </div>
                          <LessonDrawing lesson={lesson} env={env} className="h-auto w-full" />
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ))}
            </section>

            {/* ------------------------------------------- where it comes from, and what it is not */}
            <div className="mt-14 grid gap-x-14 gap-y-12 border-t border-line py-12 lg:mt-20 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:py-16">
              <section id="sources" aria-labelledby="sources-title" className="scroll-mt-24">
                <h2 id="sources-title" className="text-2xl">
                  {t("learn.course.sources")}
                </h2>
                <p className="mt-2 max-w-[66ch] text-muted">{t(`learn.originHelp.${origin}`)}</p>
                <div className="mt-6">
                  <SourceList sources={course.sources} />
                </div>
                <p className="mt-4 text-sm text-muted">{t("learn.course.version", { n: course.version })}</p>
              </section>
              <div className="space-y-10">
                {course.safety_notice && (
                  <section aria-labelledby="safety-title">
                    <h2 id="safety-title" className="text-2xl">
                      {t("learn.course.safety")}
                    </h2>
                    <p className="mt-2">{course.safety_notice}</p>
                  </section>
                )}
                <p className="text-muted">{t("learn.course.notProof")}</p>
              </div>
            </div>
          </div>
        </EnvScope>
      </TongueScope>
    </Words>
  );
}

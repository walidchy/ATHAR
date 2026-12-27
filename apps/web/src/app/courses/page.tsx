import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { BenchDrawing } from "@/components/BenchDrawing";
import { Said, TongueScope } from "@/components/learn/tongue";
import { Offline } from "@/components/Offline";
import { Empty, EnvPanel, EnvScope, Meter } from "@/components/ui";
import { capital, listOf } from "@/lib/format";
import { HOUSE, lessonHref, originOf, resume, type CourseItem } from "@/lib/learn";
import { getI18n, serverApi } from "@/lib/server";
import type { Atlas, OpenWorkshop } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.courses"), description: t("learn.list.body") };
}

export default async function CoursesPage() {
  const [{ t, locale, messages }, courses, atlas, shops] = await Promise.all([
    getI18n(),
    serverApi<CourseItem[]>("/courses", { asUser: true }),
    serverApi<Atlas>("/atlas"),
    serverApi<OpenWorkshop[]>("/workshops"),
  ]);
  if (!courses || !atlas) return <Offline />;
  const crafts = new Map(atlas.crafts.map((craft) => [craft.id, craft]));
  const kinds = new Map(shops?.map((shop) => [shop.slug, shop.kind]));
  const tongues: Record<string, string> = messages.tongue;

  return (
    <div className="wrap py-10 lg:py-14">
      <header className="max-w-3xl">
        <h1 className="title-page">{t("learn.list.title")}</h1>
        <p className="mt-4 text-lg text-muted">{t("learn.list.body")}</p>
      </header>

      {courses.length === 0 ? (
        <div className="mt-10">
          <Empty
            title={t("learn.list.empty")}
            body={t("learn.list.whyBody")}
            action={
              <Link href="/contribute" className="btn btn-env">
                {t("learn.list.whyAction")}
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-10 grid gap-8">
          {courses.map((course) => {
            const craft = crafts.get(course.craft_id);
            const env = craft?.environment ?? HOUSE;
            const kind = course.workshop_slug ? kinds.get(course.workshop_slug) : undefined;
            const target = resume(course.outline, course.progress);
            const done = new Set(course.progress?.completed_lessons);
            const here = target?.state === "continue" ? target.slug : null;
            return (
              // a course drafted from a recording keeps the language it was recorded in
              <TongueScope key={course.id} language={course.served_language}>
                <EnvScope env={env} as="article" className="panel grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                  <EnvPanel env={env} strength={0.3} className="flex flex-col gap-8 p-6 lg:p-8">
                    <div>
                      {craft && <p className="text-sm text-ivory/80">{craft.name}</p>}
                      <h2 className="mt-1 text-3xl">
                        <Link
                          href={`/courses/${course.slug}`}
                          className="decoration-2 underline-offset-[6px] hover:underline"
                          style={{ textDecorationColor: env.accent2 }}
                        >
                          <Said>{course.title}</Said>
                        </Link>
                      </h2>
                    </div>
                    {kind && (
                      <BenchDrawing kind={kind} env={env} className="mx-auto mt-auto h-44 w-auto max-w-full md:h-56" />
                    )}
                  </EnvPanel>

                  <div className="p-6 lg:p-8">
                    <p className="max-w-[60ch]">
                      <Said>{course.description}</Said>
                    </p>
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                      <span>{t(`difficulty.${course.difficulty}` as "difficulty.beginner")}</span>
                      <span>{t("unit.min", { n: course.minutes })}</span>
                      <span>
                        {capital(
                          listOf(
                            course.languages.map((code) => tongues[code] ?? code),
                            locale,
                          ),
                        )}
                      </span>
                      <span>{t(`learn.origin.${originOf(course)}`)}</span>
                    </p>

                    <ol className="mt-5 divide-y divide-line border-y border-line">
                      {course.outline.map((lesson, i) => (
                        <li key={lesson.id}>
                          <Link
                            href={lessonHref(course.slug, lesson.slug)}
                            className="group flex items-baseline gap-3 py-2.5"
                          >
                            <span className="w-5 shrink-0 text-sm tabular-nums text-muted">
                              {done.has(lesson.id) ? (
                                <Check
                                  size={16}
                                  className="translate-y-0.5 text-envtext"
                                  aria-label={t("world.done")}
                                />
                              ) : (
                                i + 1
                              )}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="font-semibold underline-offset-4 group-hover:underline">
                                <Said>{lesson.title}</Said>
                              </span>
                              {lesson.slug === here && (
                                <span className="ms-3 text-sm font-semibold text-envtext">
                                  {t("learn.course.here")}
                                </span>
                              )}
                            </span>
                            <span className="shrink-0 text-sm text-muted">{t("unit.min", { n: lesson.minutes })}</span>
                          </Link>
                        </li>
                      ))}
                    </ol>

                    <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
                      {target && (
                        <Link href={lessonHref(course.slug, target.slug)} className="btn btn-env">
                          {t(
                            target.state === "continue"
                              ? "learn.card.resume"
                              : target.state === "again"
                                ? "learn.card.again"
                                : "learn.card.start",
                          )}
                        </Link>
                      )}
                      {course.progress && (
                        <div className="min-w-40 flex-1">
                          <Meter value={course.progress.percent} label={course.title} />
                          <p className="mt-1.5 text-sm text-muted">
                            {course.progress.completed
                              ? t("learn.card.finished")
                              : t("learn.card.done", { done: done.size, total: course.lesson_count })}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </EnvScope>
              </TongueScope>
            );
          })}
        </div>
      )}

      {courses.length > 0 && (
        <aside className="mt-14 grid gap-x-10 gap-y-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          <div>
            <h2 className="text-xl">{t("learn.list.whyTitle")}</h2>
            <p className="mt-2 max-w-[70ch] text-muted">{t("learn.list.whyBody")}</p>
          </div>
          <Link href="/contribute" className="btn btn-ghost">
            {t("learn.list.whyAction")}
          </Link>
        </aside>
      )}
    </div>
  );
}

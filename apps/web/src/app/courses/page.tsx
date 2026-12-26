import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, FlaskConical, Mic, ScrollText } from "lucide-react";
import { Offline } from "@/components/Offline";
import { Empty, EnvPanel, EnvScope, Eyebrow, Meter } from "@/components/ui";
import { Said, TongueScope } from "@/components/learn/tongue";
import { lessonHref, originOf, resume, type CourseItem } from "@/lib/learn";
import { getI18n, serverApi } from "@/lib/server";
import type { Atlas } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("learn.list.eyebrow"), description: t("learn.list.body") };
}

const ORIGIN = { editorial: ScrollText, recording: Mic, sample: FlaskConical } as const;

export default async function CoursesPage() {
  const [{ t }, courses, atlas] = await Promise.all([
    getI18n(),
    serverApi<CourseItem[]>("/courses", { asUser: true }),
    serverApi<Atlas>("/atlas"),
  ]);
  if (!courses || !atlas) return <Offline />;
  const crafts = new Map(atlas.crafts.map((craft) => [craft.id, craft]));
  const steps = [t("learn.list.step1"), t("learn.list.step2"), t("learn.list.step3"), t("learn.list.step4")];

  return (
    <div className="wrap py-10 lg:py-14">
      <header className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-end">
        <div>
          <Eyebrow>{t("learn.list.eyebrow")}</Eyebrow>
          <h1 className="mt-4 text-[clamp(2rem,4vw,3.2rem)]">{t("learn.list.title")}</h1>
          <p className="mt-4 max-w-[58ch] text-lg text-muted">{t("learn.list.body")}</p>
        </div>
        <div>
          <p className="eyebrow">{t("learn.list.steps")}</p>
          <ol className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2 text-[0.95rem]">
            {steps.map((step, i) => (
              <li key={step} className="flex items-baseline gap-2 border-t border-line pt-2">
                <span className="display text-lg tabular-nums text-muted">{i + 1}</span>
                <span className="font-medium">{step}</span>
              </li>
            ))}
          </ol>
        </div>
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
        <ul className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {courses.map((course) => {
            const craft = crafts.get(course.craft_id);
            const target = resume(course.outline, course.progress);
            const going = target?.state === "continue";
            const done = course.progress?.completed_lessons.length ?? 0;
            const origin = originOf(course);
            const Origin = ORIGIN[origin];
            const face = (
              <>
                <p className="text-sm opacity-80">{craft?.name}</p>
                <h2 className="mt-auto pt-10 text-[1.7rem] leading-tight underline-offset-4 group-hover:underline">
                  <Said>{course.title}</Said>
                </h2>
              </>
            );
            const card = (
              <>
                <Link href={`/courses/${course.slug}`} className="group block focus-visible:outline-offset-4">
                  {craft ? (
                    <EnvPanel env={craft.environment} className="flex min-h-[11.5rem] flex-col p-6" strength={0.3}>
                      {face}
                    </EnvPanel>
                  ) : (
                    <div className="flex min-h-[11.5rem] flex-col bg-[var(--fg)] p-6 text-[var(--bg)]">{face}</div>
                  )}
                </Link>
                <div className="flex flex-1 flex-col p-6">
                  <p>
                    <Said>{course.description}</Said>
                  </p>
                  <ul className="mt-4 flex flex-wrap gap-1.5 text-sm">
                    <li className="chip">{t(`difficulty.${course.difficulty}` as "difficulty.beginner")}</li>
                    <li className="chip">{t("unit.lessons", { n: course.lesson_count })}</li>
                    <li className="chip">
                      <Clock size={13} aria-hidden="true" className="me-1 inline" />
                      {t("unit.min", { n: course.minutes })}
                    </li>
                    <li className="chip uppercase tracking-wider">{course.languages.join(" · ")}</li>
                  </ul>
                  <p className="mt-4 flex items-center gap-2 text-sm text-muted">
                    <Origin size={15} aria-hidden="true" className="shrink-0" />
                    {t(`learn.origin.${origin}`)}
                  </p>
                  {course.progress && (
                    <div className="mt-4">
                      <Meter value={course.progress.percent} label={course.title} />
                      <p className="mt-1.5 text-xs text-muted">
                        {course.progress.completed
                          ? t("learn.card.finished")
                          : t("learn.card.done", { done, total: course.lesson_count })}
                      </p>
                    </div>
                  )}
                  <div className="mt-auto pt-6">
                    <Link
                      href={going && target ? lessonHref(course.slug, target.slug) : `/courses/${course.slug}`}
                      className="btn btn-env"
                    >
                      {going
                        ? t("learn.card.resume")
                        : target?.state === "again"
                          ? t("learn.card.again")
                          : t("learn.card.details")}
                      <ArrowRight size={16} aria-hidden="true" className="rtl:rotate-180" />
                    </Link>
                  </div>
                </div>
              </>
            );
            return (
              <li key={course.id} className="flex">
                {/* a course drafted from a recording keeps the language it was recorded in */}
                <TongueScope language={course.served_language}>
                  {craft ? (
                    <EnvScope env={craft.environment} as="article" className="panel flex w-full flex-col">
                      {card}
                    </EnvScope>
                  ) : (
                    <article className="panel flex w-full flex-col">{card}</article>
                  )}
                </TongueScope>
              </li>
            );
          })}
        </ul>
      )}

      {courses.length > 0 && (
        <aside className="mt-12 grid gap-4 border-t border-line pt-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          <div>
            <h2 className="text-xl">{t("learn.list.whyTitle")}</h2>
            <p className="mt-2 max-w-[70ch] text-muted">{t("learn.list.whyBody")}</p>
          </div>
          <Link href="/contribute" className="btn btn-ghost">
            <Mic size={16} aria-hidden="true" />
            {t("learn.list.whyAction")}
          </Link>
        </aside>
      )}
    </div>
  );
}

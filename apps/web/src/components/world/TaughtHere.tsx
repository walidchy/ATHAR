import Link from "next/link";
import { Check, Clock } from "lucide-react";
import { Star } from "@/components/Logo";
import { PathSteps } from "@/components/PathSteps";
import { LevelStar, Meter } from "@/components/ui";
import { Section } from "@/components/world/parts";
import { listOf } from "@/lib/format";
import { getI18n } from "@/lib/server";
import type { World } from "@/lib/types";
import { own } from "@/lib/world";

const level = (key: string) => `difficulty.${key}` as "difficulty.beginner";

/** The short routes through the craft. The one to follow now is open, the others wait folded. */
export async function Paths({ world }: { world: World }) {
  const { t } = await getI18n();
  if (world.paths.length === 0) return null;
  const now = Math.max(
    0,
    world.paths.findIndex((path) => path.done < path.items.length),
  );
  return (
    <Section id="paths" title={t("world.paths")} body={t("world.pathsBody")}>
      <div className="divide-y divide-line border-y border-line">
        {world.paths.map((path, i) => (
          <details key={path.slug} open={i === now} className="fold py-4">
            <summary>
              <h3 className="text-xl">{path.title}</h3>
              <span className="flex flex-wrap gap-x-3 text-sm font-normal text-muted">
                <span>{t(level(path.difficulty))}</span>
                <span>{t("unit.min", { n: path.minutes })}</span>
                {world.signed_in && (
                  <span>{t("world.pathProgress", { done: path.done, total: path.items.length })}</span>
                )}
              </span>
            </summary>
            <p className="mt-2 text-muted">{path.description}</p>
            <div className="mt-4">
              <PathSteps items={path.items} t={t} next={path.items.find((item) => !item.done)?.href} />
            </div>
          </details>
        ))}
      </div>
    </Section>
  );
}

export async function Lessons({ world }: { world: World }) {
  const { t, locale, messages } = await getI18n();
  const courses = own(world, world.courses);
  if (courses.length === 0) return null;
  const tongues: Record<string, string> = messages.tongue;
  // a lesson written in one language other than the reader's is marked, so that it is read out in its own voice
  const foreign = (languages: string[]) =>
    languages.length === 1 && languages[0] !== locale ? languages[0] : undefined;
  return (
    <Section id="lessons" title={t("world.lessons")} body={t("world.lessonsBody")}>
      <ul className="divide-y divide-line border-y border-line">
        {courses.map((course) => (
          <li key={course.slug} className="flex flex-wrap items-center gap-x-6 gap-y-4 py-5">
            <div className="min-w-0 flex-1 basis-80">
              <h3 className="text-xl" lang={foreign(course.languages)}>
                <Link href={`/courses/${course.slug}`} className="underline-offset-4 hover:underline">
                  {course.title}
                </Link>
              </h3>
              <p className="mt-1 text-muted" lang={foreign(course.languages)}>
                {course.description}
              </p>
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                <span>{t(level(course.difficulty))}</span>
                <span>{t("unit.lessons", { n: course.lesson_count })}</span>
                <span className="inline-flex items-center gap-1">
                  <Clock size={14} aria-hidden="true" />
                  {t("unit.min", { n: course.minutes })}
                </span>
                {course.figures > 0 && <span>{t("unit.figures", { n: course.figures })}</span>}
                <span>
                  {listOf(
                    course.languages.map((code) => tongues[code] ?? code.toUpperCase()),
                    locale,
                  )}
                </span>
              </p>
              {world.signed_in && (
                <div className="mt-3 flex items-center gap-3">
                  <Meter
                    value={(course.done / Math.max(course.lesson_count, 1)) * 100}
                    label={course.title}
                    className="max-w-56"
                  />
                  <span className="shrink-0 text-xs text-muted">
                    {t("learn.card.done", { done: course.done, total: course.lesson_count })}
                  </span>
                </div>
              )}
            </div>
            <Link href={course.resume ?? `/courses/${course.slug}`} className="btn btn-env">
              {course.done > 0 ? t("world.resumeCourse") : t("world.startCourse")}
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** Each bench with its exercises. An exercise is a star here too: raw until it is passed, then glazed. */
export async function Studios({ world }: { world: World }) {
  const { t } = await getI18n();
  return own(world, world.workshops).map((shop, i) => (
    // the page's own links point at #studio: the first bench answers, the others are named
    <Section key={shop.slug} id={i === 0 ? "studio" : `studio-${shop.slug}`} title={shop.title} body={shop.description}>
      <ul className="grid gap-px border border-line bg-line sm:grid-cols-2">
        {shop.challenges.map((exercise) => (
          <li key={exercise.id} className="flex gap-3 bg-card p-4 sm:last:odd:col-span-2">
            <LevelStar level={exercise.passed ? "taught" : "named"} size={22} className="mt-0.5" />
            <div className="min-w-0 flex-1">
              <h3 className="font-sans text-base font-semibold leading-snug tracking-normal">
                <Link
                  href={`/workshops/${shop.slug}?challenge=${exercise.id}`}
                  className="underline-offset-4 hover:underline"
                >
                  {exercise.title}
                </Link>
              </h3>
              <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-muted">
                <span>{t(level(exercise.level))}</span>
                {exercise.minutes > 0 && <span>{t("unit.min", { n: exercise.minutes })}</span>}
                {exercise.passed && <span className="font-semibold text-envtext">{t("world.passed")}</span>}
                {exercise.best_score != null && <span>{t("world.best", { n: exercise.best_score })}</span>}
                {exercise.attempts > 0 && <span>{t("unit.attempts", { n: exercise.attempts })}</span>}
              </p>
              {exercise.lesson && (
                <p className="mt-1 text-sm text-muted">
                  <Link href={exercise.lesson.href} className="link link-quiet">
                    {t("world.taughtIn", { lesson: exercise.lesson.title })}
                  </Link>
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link href={`/workshops/${shop.slug}`} className="btn">
          {t("world.openStudio")}
        </Link>
        <p className="min-w-0 flex-1 basis-72 text-sm">
          <span className="font-semibold">{t("world.studioCannot")}.</span>{" "}
          <span className="text-muted">{shop.limitation}</span>
        </p>
      </div>
    </Section>
  ));
}

export async function Projects({ world }: { world: World }) {
  const { t } = await getI18n();
  if (world.projects.length === 0) return null;
  return (
    <Section id="projects" title={t("world.projects")} body={t("world.projectsBody")}>
      <div className="space-y-6">
        {world.projects.map((project) => (
          <article key={project.slug} className="panel p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
              <div className="min-w-0 flex-1 basis-72">
                <h3 className="text-2xl">{project.title}</h3>
                <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted">
                  <span>{t(level(project.difficulty))}</span>
                  <span>{t("unit.min", { n: project.minutes })}</span>
                  <span>{t("world.checked", { n: project.steps })}</span>
                </p>
                <p className="mt-3">{project.brief}</p>
                <p className="mt-2 text-muted">
                  <span className="font-semibold text-fg">{t("world.result")}.</span> {project.result}
                </p>
              </div>
              <div className="flex flex-col items-stretch gap-2">
                <Link href={project.href} className="btn btn-env">
                  {t("world.startProject")}
                </Link>
                {project.passed && (
                  <p className="flex items-center justify-center gap-1 text-sm font-semibold text-envtext">
                    <Check size={14} aria-hidden="true" />
                    {t("world.projectKept")}
                  </p>
                )}
              </div>
            </div>
            <details className="fold mt-5 border-t border-line pt-4">
              <summary>{t("world.projectMore")}</summary>
              <div className="mt-4 grid gap-x-8 gap-y-6 md:grid-cols-2">
                <div>
                  <h4 className="eyebrow">{t("world.objectives")}</h4>
                  <ul className="mt-2 space-y-1.5 text-ui">
                    {project.objectives.map((objective) => (
                      <li key={objective} className="flex gap-2">
                        <Star size={10} className="mt-1.5 shrink-0 text-env" />
                        {objective}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="eyebrow">{t("world.materials")}</h4>
                  <ul className="mt-2 space-y-1.5 text-ui">
                    {project.materials.map((material) => (
                      <li key={material} className="flex gap-2">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 bg-env2" />
                        {material}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              {project.prerequisites.length > 0 && (
                <div className="mt-6">
                  <h4 className="eyebrow mb-3">{t("world.before")}</h4>
                  <PathSteps items={project.prerequisites} t={t} />
                </div>
              )}
            </details>
          </article>
        ))}
      </div>
    </Section>
  );
}

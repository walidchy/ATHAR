import Link from "next/link";
import { Check } from "lucide-react";
import { BenchPanel } from "@/components/BenchPanel";
import { LessonDrawing } from "@/components/learn/LessonDrawing";
import { Said, TongueScope } from "@/components/learn/tongue";
import { PathArticle } from "@/components/PathArticle";
import { StarMark } from "@/components/space/StarMark";
import { StarLine } from "@/components/StarLine";
import { Meter } from "@/components/ui";
import { Section } from "@/components/world/parts";
import { signInHref } from "@/lib/door";
import { capital, cx, listOf } from "@/lib/format";
import { lessonHref } from "@/lib/learn";
import { rowsOf } from "@/lib/rows";
import { getI18n } from "@/lib/server";
import type { World, WorldCourse, WorldProject } from "@/lib/types";
import { own } from "@/lib/world";

const level = (key: string) => `difficulty.${key}` as "difficulty.beginner";

/** The short routes through the craft, each along its line of stars. */
export async function Paths({ world }: { world: World }) {
  const { t } = await getI18n();
  if (world.paths.length === 0) return null;
  return (
    <Section id="paths" title={t("world.paths")} body={t("world.pathsBody")}>
      <div className="mt-7 border-b border-line">
        {world.paths.map((path) => (
          <PathArticle key={path.slug} path={path} env={world.environment} heading="h3" />
        ))}
      </div>
    </Section>
  );
}

/** The lessons of a course side by side: their drawings make one frieze, and each has its name under it. */
async function Frieze({ course, world }: { course: WorldCourse; world: World }) {
  const { t } = await getI18n();
  return (
    <ol className="frieze mt-7" style={rowsOf(course.outline.length)}>
      {course.outline.map((lesson) => (
        <li key={lesson.id} className="opened">
          <LessonDrawing lesson={lesson} env={world.environment} className="frieze-drawing" />
          <div className="frieze-name">
            <StarMark state={lesson.done ? "laid" : "pencil"} size={24} />
            <div className="min-w-0">
              <Link
                href={lessonHref(course.slug, lesson.slug)}
                className="opens link-name block text-balance font-semibold leading-snug"
              >
                <Said>{lesson.title}</Said>
              </Link>
              <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-muted">
                {lesson.done && <span className="font-semibold text-envtext">{t("world.done")}</span>}
                <span>{t("unit.min", { n: lesson.minutes })}</span>
              </p>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** What is taught, course after course. */
export async function Lessons({ world }: { world: World }) {
  const { t, locale, messages } = await getI18n();
  const courses = own(world, world.courses);
  if (courses.length === 0) return null;
  const tongues: Record<string, string> = messages.tongue;
  return (
    <div id="lessons" className="wrap scroll-mt-16">
      {courses.map((course) => (
        <TongueScope key={course.slug} language={course.served_language}>
          <article className="pt-14 lg:pt-20">
            <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
              <div className="min-w-0 max-w-[62ch]">
                <h2 className="text-3xl">
                  <Link href={`/courses/${course.slug}`} className="link-name">
                    <Said>{course.title}</Said>
                  </Link>
                </h2>
                <p className="mt-2 text-muted">
                  <Said>{course.description}</Said>
                </p>
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                  <span>{t(level(course.difficulty))}</span>
                  {world.signed_in && course.done > 0 && (
                    <span className="font-semibold text-fg">
                      {t("learn.card.done", { done: course.done, total: course.lesson_count })}
                    </span>
                  )}
                  <span>{t("unit.min", { n: course.minutes })}</span>
                  <span>
                    {capital(
                      listOf(
                        course.languages.map((code) => tongues[code] ?? code),
                        locale,
                      ),
                    )}
                  </span>
                </p>
              </div>
              <Link href={course.resume ?? `/courses/${course.slug}`} className="btn btn-env">
                {course.done > 0 ? t("world.resumeCourse") : t("world.startCourse")}
              </Link>
            </div>
            <Frieze course={course} world={world} />
          </article>
        </TongueScope>
      ))}
    </div>
  );
}

export function Studios({ world }: { world: World }) {
  const shops = own(world, world.workshops);
  if (shops.length === 0) return null;
  return (
    <div id="studio" className="wrap grid scroll-mt-20 gap-8 pt-14 lg:pt-20">
      {shops.map((shop) => (
        <BenchPanel key={shop.slug} shop={shop} env={world.environment} />
      ))}
    </div>
  );
}

function Points({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h3 className="text-lg">{title}</h3>
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {items.map((item) => (
          <li key={item} className="py-2">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A piece of one's own: what it is, what is learned by making it, and what to have done before. */
async function Project({ project }: { project: WorldProject }) {
  const { t } = await getI18n();
  return (
    <article className="panel grid gap-x-14 gap-y-10 p-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:p-10">
      <div>
        <h2 className="text-3xl">{project.title}</h2>
        <p className="mt-2 flex flex-wrap gap-x-4 text-sm text-muted">
          <span>{t("world.next.projectType")}</span>
          <span>{t(level(project.difficulty))}</span>
          <span>{t("unit.min", { n: project.minutes })}</span>
          <span>{t("world.checked", { n: project.steps })}</span>
        </p>
        <p className="mt-4 text-lg">{project.brief}</p>
        <p className="mt-3 text-muted">
          <span className="font-semibold text-fg">{t("world.result")}.</span> {project.result}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Link href={project.href} className="btn btn-env">
            {t("world.startProject")}
          </Link>
          {project.passed && (
            <p className="flex items-center gap-1.5 text-sm font-semibold text-envtext">
              <Check size={16} aria-hidden="true" />
              {t("world.projectKept")}
            </p>
          )}
        </div>
        <p className="mt-5 max-w-[60ch] text-sm text-muted">{t("world.projectsBody")}</p>
      </div>
      <Points title={t("world.objectives")} items={project.objectives} />
      {project.prerequisites.length > 0 && (
        <div>
          <h3 className="text-lg">{t("world.before")}</h3>
          <StarLine
            className="mt-2"
            steps={project.prerequisites.map((need) => ({
              href: need.href,
              title: need.title,
              notes: [
                need.type === "lesson" ? t("world.next.lesson") : t("world.next.challenge"),
                t("unit.min", { n: need.minutes }),
              ],
              done: need.done,
            }))}
            doneLabel={t("world.done")}
          />
        </div>
      )}
      <Points title={t("world.materials")} items={project.materials} />
    </article>
  );
}

export function Projects({ world }: { world: World }) {
  if (world.projects.length === 0) return null;
  return (
    <div id="projects" className="wrap grid scroll-mt-20 gap-8 pt-14 lg:pt-20">
      {world.projects.map((project) => (
        <Project key={project.slug} project={project} />
      ))}
    </div>
  );
}

/** What the studio can check, and for a learner how much of it they have shown. */
export async function Skills({ world }: { world: World }) {
  const { t } = await getI18n();
  if (world.skills.length === 0) return null;
  return (
    <Section
      id="skills"
      band
      title={t("world.skills")}
      body={t(world.signed_in ? "world.skillsBody" : "world.skillsBodyVisitor")}
      action={
        !world.signed_in && (
          <Link href={signInHref(`/crafts/${world.slug}`)} className="link text-envtext">
            {t("world.signInTrack")}
          </Link>
        )
      }
    >
      <ul className={cx("grid gap-x-10 sm:grid-cols-2", world.signed_in ? "gap-y-7" : "gap-y-3")}>
        {world.skills.map((skill) => (
          <li key={skill.id} className={skill.mastery == null ? "border-t border-line pt-3" : undefined}>
            <p className="flex items-baseline justify-between gap-4">
              <bdi className="font-semibold" lang={skill.language}>
                {skill.name}
              </bdi>
              <span className="shrink-0 text-sm text-muted">
                {skill.state ? t(`world.skillState.${skill.state}`) : t(level(skill.difficulty))}
              </span>
            </p>
            {skill.mastery != null && (
              <>
                <Meter value={skill.mastery * 100} label={skill.name} className="mt-2" />
                <p className="mt-1.5 text-sm text-muted">
                  {t("world.proven", { proven: skill.proven ?? 0, exercises: skill.exercises ?? 0 })}
                </p>
              </>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}

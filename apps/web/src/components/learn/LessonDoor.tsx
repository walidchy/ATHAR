"use client";

import { useId, useState } from "react";
import { CircleCheck, MessageCircle } from "lucide-react";
import { LessonDrawing } from "@/components/learn/LessonDrawing";
import { SaveButton } from "@/components/learn/SaveButton";
import { Said } from "@/components/learn/tongue";
import { StarMark } from "@/components/space/StarMark";
import { StarLine } from "@/components/StarLine";
import { Crumbs, EnvPanel } from "@/components/ui";
import { useT } from "@/i18n/client";
import { cx } from "@/lib/format";
import { lessonHref, type LessonPage } from "@/lib/learn";
import type { Environment } from "@/lib/types";

/**
 * The lessons of the course, joined by a line. On a phone their names would push the lesson off the screen: the
 * stars alone say where we are, and unfold the names.
 */
function Route({ lesson, finished }: { lesson: LessonPage; finished: ReadonlySet<string> }) {
  const { t } = useT();
  const { slug, lessons } = lesson.course;
  const [open, setOpen] = useState(false);
  const id = useId();
  const steps = lessons.map((item) => ({
    href: lessonHref(slug, item.slug),
    title: item.title,
    notes: [t("unit.min", { n: item.minutes })],
    done: finished.has(item.id),
    begun: item.id === lesson.id,
  }));
  return (
    <nav aria-label={t("learn.lesson.path")} className="mt-7 border-t border-ivory/20 pt-4 sm:pt-5">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-4 text-sm sm:hidden"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        <span className="flex flex-wrap gap-1">
          {steps.map((step) => (
            <StarMark key={step.href} state={step.done ? "laid" : step.begun ? "begun" : "pencil"} size={24} />
          ))}
        </span>
        <span className="link shrink-0">{t(open ? "learn.lesson.hidePath" : "learn.lesson.showPath")}</span>
      </button>
      <div id={id} className={cx("max-sm:mt-2", !open && "max-sm:hidden")}>
        <StarLine
          steps={steps}
          doneLabel={t("learn.course.done")}
          here={lessonHref(slug, lesson.slug)}
          hereLabel={t("learn.course.here")}
          hereIs="page"
        />
      </div>
    </nav>
  );
}

/** The top of a lesson: what it is about, where it stands in its course, and the way to the other lessons. */
export function LessonDoor({
  lesson,
  env,
  back,
  done,
  finished,
}: {
  lesson: LessonPage;
  env: Environment;
  /** the page to come back to after signing in */
  back: string;
  done: boolean;
  finished: ReadonlySet<string>;
}) {
  const { t } = useT();
  const { course } = lesson;
  const alone = course.lessons.length === 1;
  const about = course.lessons.find((item) => item.id === lesson.id);
  return (
    <EnvPanel env={env} strength={0.24}>
      <div className={cx("wrap pt-7", alone ? "pb-9" : "pb-5 sm:pb-6")}>
        <Crumbs
          onDark
          label={t("nav.crumbs")}
          items={[
            { href: "/courses", label: t("nav.courses") },
            { href: `/courses/${course.slug}`, label: course.title },
            // a lesson made from one recording carries the name of its course: once is enough
            ...(lesson.title === course.title ? [] : [{ label: lesson.title }]),
          ]}
        />
        <div className="mt-6 grid items-center gap-x-12 sm:grid-cols-[minmax(0,1fr)_8.5rem] lg:grid-cols-[minmax(0,1fr)_12rem]">
          <div>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ivory/85">
              {!alone && <span>{t("learn.lesson.position", { a: lesson.position, b: lesson.total })}</span>}
              <span>{t("unit.min", { n: lesson.minutes })}</span>
              {done && (
                <span className="inline-flex items-center gap-1.5 font-semibold text-ivory">
                  <CircleCheck size={15} aria-hidden="true" />
                  {t("learn.lesson.finished")}
                </span>
              )}
            </p>
            <h1 className="mt-2.5 text-[clamp(2rem,4vw,3.1rem)]">
              <Said>{lesson.title}</Said>
            </h1>
            <p className="mt-3 max-w-[56ch] text-lg text-ivory/90">
              <Said>{lesson.summary}</Said>
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <SaveButton kind="lesson" id={lesson.id} initial={lesson.bookmarked} back={back} className="btn-sm" />
              {/* on a narrow screen the mentor sits under the lesson: this is the way down to it */}
              <span className="lg:hidden">
                <a href="#lesson-panel" className="btn btn-ghost btn-sm">
                  <MessageCircle size={15} aria-hidden="true" />
                  {t("learn.lesson.toPanel")}
                </a>
              </span>
            </div>
          </div>
          {about && <LessonDrawing onPanel lesson={about} env={env} className="hidden h-auto w-full sm:block" />}
        </div>
        {!alone && <Route lesson={lesson} finished={finished} />}
      </div>
    </EnvPanel>
  );
}

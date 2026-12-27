"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { BenchDrawing } from "@/components/BenchDrawing";
import { Button } from "@/components/Button";
import type { Bench } from "@/components/learn/Blocks";
import { LessonDrawing } from "@/components/learn/LessonDrawing";
import { Said } from "@/components/learn/tongue";
import { StarMark } from "@/components/space/StarMark";
import { EnvPanel } from "@/components/ui";
import { useT } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { signInHref } from "@/lib/door";
import { cx } from "@/lib/format";
import { following, lessonHref, type LessonPage } from "@/lib/learn";
import type { Environment } from "@/lib/types";

/**
 * What closes a lesson: whether it is finished, and one place to go on to. That is the lesson that follows, or one
 * left unfinished; when there is none, the bench.
 */
export function LessonEnd({
  lesson,
  env,
  bench,
  back,
  done,
  finished,
  busy,
  onFinish,
}: {
  lesson: LessonPage;
  env: Environment;
  bench: Bench | null;
  /** the page to come back to after signing in */
  back: string;
  done: boolean;
  finished: ReadonlySet<string>;
  busy: boolean;
  /** for a lesson without a quiz: the learner says when it is done */
  onFinish: () => void;
}) {
  const { t } = useT();
  const { user } = useAuth();
  const { course, previous } = lesson;
  const after = following(course.lessons, lesson.id, user ? finished : null);
  return (
    <section aria-labelledby="after-title" className="mt-14">
      {!done && !lesson.quiz_id && (
        <div className="mb-10 border-t border-line pt-8">
          {user ? (
            <>
              <Button className="btn btn-env" busy={busy} onClick={() => !busy && onFinish()}>
                <Check size={16} aria-hidden="true" />
                {t("learn.lesson.finish")}
              </Button>
              <p className="mt-3 text-sm text-muted">{t("learn.lesson.finishHelp")}</p>
            </>
          ) : (
            <Link href={signInHref(back)} className="link text-envtext">
              {t("learn.lesson.signInFinish")}
            </Link>
          )}
        </div>
      )}
      <EnvPanel env={env} className="cut cut-lg">
        <div className="grid items-center gap-x-10 gap-y-7 p-6 sm:grid-cols-[minmax(0,1fr)_9rem] sm:p-8">
          <div>
            <div role="status">
              {done && (
                <p className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <StarMark state="laid" size={30} />
                  <span className="font-semibold">{t("learn.lesson.finished")}</span>
                  {course.lessons.length > 1 && (
                    <span className="text-ivory/85">
                      {t("learn.card.done", { done: finished.size, total: course.lessons.length })}
                    </span>
                  )}
                </p>
              )}
            </div>
            {after ? (
              <>
                {after.left && <p className="mb-1 text-sm text-ivory/85">{t("learn.lesson.left")}</p>}
                <h2 id="after-title" className="text-2xl sm:text-3xl">
                  <Said>{after.lesson.title}</Said>
                </h2>
                <p className="mt-2 text-ivory/90">
                  <Said>{after.lesson.summary}</Said>
                </p>
                <Link
                  href={lessonHref(course.slug, after.lesson.slug)}
                  className={cx("btn mt-6", done ? "btn-gold" : "btn-ghost")}
                >
                  {t(after.left ? "learn.lesson.open" : "learn.lesson.next")}
                </Link>
              </>
            ) : (
              <>
                <h2 id="after-title" className="text-2xl sm:text-3xl">
                  {t(done && course.lessons.length === finished.size ? "learn.lesson.courseDone" : "learn.lesson.last")}
                </h2>
                <p className="mt-2 max-w-[52ch] text-ivory/90">{t("learn.lesson.courseDoneBody")}</p>
                <div className="mt-6 flex flex-wrap gap-3">
                  {lesson.workshop && (
                    <Link href={`/workshops/${lesson.workshop.slug}`} className="btn btn-gold">
                      {t("learn.lesson.toBench")}
                    </Link>
                  )}
                  {course.craft && (
                    <Link href={`/crafts/${course.craft.slug}`} className="btn btn-ghost">
                      {t("learn.lesson.toCraft")}
                    </Link>
                  )}
                </div>
              </>
            )}
          </div>
          {after ? (
            <LessonDrawing
              onPanel
              lesson={after.lesson}
              env={env}
              className="h-auto w-32 max-sm:order-first sm:w-full"
            />
          ) : (
            bench && <BenchDrawing kind={bench.shop.kind} env={env} className="hidden h-auto w-full sm:block" />
          )}
        </div>
      </EnvPanel>
      <p className="mt-5 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 text-ui">
        {previous && (
          <Link href={lessonHref(course.slug, previous.slug)} className="link link-quiet">
            {t("learn.lesson.before", { title: previous.title })}
          </Link>
        )}
        <Link href={`/courses/${course.slug}`} className="link link-quiet">
          {t("learn.lesson.backToCourse")}
        </Link>
      </p>
    </section>
  );
}

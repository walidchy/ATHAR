"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Blocks, type Bench } from "@/components/learn/Blocks";
import { LessonDoor } from "@/components/learn/LessonDoor";
import { LessonEnd } from "@/components/learn/LessonEnd";
import { LessonPanel } from "@/components/learn/LessonPanel";
import { LessonQuiz } from "@/components/learn/Quiz";
import { TongueScope } from "@/components/learn/tongue";
import { VideoPlayer, type PlayerControl } from "@/components/learn/VideoPlayer";
import { useToast } from "@/components/Providers";
import { Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useServed } from "@/lib/fresh";
import { HOUSE, lessonHref, type LessonPage, type QuizResult } from "@/lib/learn";

/**
 * One lesson, as a place to work: the course it belongs to above it, the lesson with its figure, its exercise and
 * its quiz, and beside it the mentor, the notes and the sources.
 */
export function LessonPlayer({
  lesson,
  bench,
  startAt,
}: {
  lesson: LessonPage;
  /** the bench this lesson leads to; null when it leads to none */
  bench: Bench | null;
  startAt: number;
}) {
  const { t, tx, locale } = useT();
  const { user } = useAuth();
  const toast = useToast();
  const { course } = lesson;
  const env = course.craft?.environment ?? HOUSE;
  const back = lessonHref(course.slug, lesson.slug);
  const [done, setDone] = useServed(lesson.progress?.completed ?? false);
  const finished = useMemo<ReadonlySet<string>>(
    () => new Set(course.lessons.filter((item) => item.done || (done && item.id === lesson.id)).map((item) => item.id)),
    [course.lessons, lesson.id, done],
  );
  const [busy, setBusy] = useState(false);
  const control = useRef<PlayerControl | null>(null);
  const opened = useRef<string | null>(null);
  const signedIn = Boolean(user);
  const seek = lesson.video?.src ? (seconds: number) => control.current?.seek(seconds) : undefined;
  // a step of the lesson already opens its own moment: only the other chapters are listed beside the recording
  const steps = new Set(lesson.blocks.flatMap((block) => (block.type === "clip" ? [block.start_seconds] : [])));
  const chapters = lesson.chapters.filter((chapter) => !steps.has(chapter.start_seconds));

  // opening a lesson is what makes it "the lesson I was in": the course page sends the learner back here
  useEffect(() => {
    if (!signedIn || opened.current === lesson.id) return;
    opened.current = lesson.id;
    api.post(`/lessons/${lesson.id}/progress`, {}).catch(() => undefined);
  }, [signedIn, lesson.id]);

  const marked = (result: QuizResult) => {
    if (result.passed) setDone(true);
  };
  const finish = async () => {
    setBusy(true);
    try {
      const answer = await api.post<{ completed: boolean; earned: string[] }>(`/lessons/${lesson.id}/progress`, {
        completed: true,
      });
      if (answer.completed) setDone(true);
      answer.earned.forEach((code) => toast(t("achievement.earned", { name: tx(`achievement.${code}`, code) })));
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      toast(
        status === 409 ? t("learn.lesson.needQuiz") : status === 401 ? t("state.signInNeeded") : t("state.failed"),
        "warn",
      );
    } finally {
      setBusy(false);
    }
  };
  const keepTime = signedIn
    ? (seconds: number) => {
        api.post(`/lessons/${lesson.id}/progress`, { playback_seconds: Math.floor(seconds) }).catch(() => undefined);
      }
    : undefined;

  return (
    <TongueScope language={lesson.served_language}>
      <LessonDoor lesson={lesson} env={env} back={back} done={done} finished={finished} />
      <div className="wrap grid grid-cols-1 gap-x-14 gap-y-12 py-9 lg:grid-cols-[minmax(0,1fr)_23rem] lg:py-12">
        <article className="min-w-0">
          {lesson.served_language !== locale && (
            <div className="mb-8">
              <Notice>
                {t("learn.lesson.otherLanguage", {
                  language: tx(`tongue.${lesson.served_language}`, lesson.served_language.toUpperCase()),
                })}
              </Notice>
            </div>
          )}
          {lesson.video && (
            <div className="mb-10">
              <VideoPlayer
                video={lesson.video}
                chapters={chapters}
                title={lesson.title}
                startAt={startAt}
                resumeAt={lesson.progress?.playback_seconds ?? 0}
                control={control}
                onProgress={keepTime}
              />
            </div>
          )}
          <Blocks blocks={lesson.blocks} bench={bench} onSeek={seek} />
          {lesson.quiz_id && (
            <section id="quiz" aria-labelledby="quiz-title" className="mt-14 scroll-mt-24 border-t border-line pt-10">
              <h2 id="quiz-title" className="text-3xl">
                {t("learn.quiz.title")}
              </h2>
              <LessonQuiz
                quizId={lesson.quiz_id}
                back={back}
                passedBefore={lesson.progress?.quiz_passed === true}
                onSeek={seek}
                onMarked={marked}
              />
            </section>
          )}
          <LessonEnd
            lesson={lesson}
            env={env}
            bench={bench}
            back={back}
            done={done}
            finished={finished}
            busy={busy}
            onFinish={() => void finish()}
          />
        </article>
        <LessonPanel lesson={lesson} back={back} control={control} onSeek={seek} />
      </div>
    </TongueScope>
  );
}

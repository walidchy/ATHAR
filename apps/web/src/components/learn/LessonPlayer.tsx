"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleCheck,
  Clock,
  Hammer,
  Library,
  MessageCircle,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { Blocks } from "@/components/learn/Blocks";
import { Mentor } from "@/components/learn/Mentor";
import { LessonNotes } from "@/components/learn/Notes";
import { LessonQuiz } from "@/components/learn/Quiz";
import { SaveButton } from "@/components/learn/SaveButton";
import { SourceList } from "@/components/learn/SourceList";
import { Said, TongueScope } from "@/components/learn/tongue";
import { VideoPlayer, type PlayerControl } from "@/components/learn/VideoPlayer";
import { useToast } from "@/components/Providers";
import { Crumbs, EnvPanel, Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { signInHref } from "@/lib/door";
import { cx } from "@/lib/format";
import { HOUSE, lessonHref, type LessonPage, type QuizResult } from "@/lib/learn";

/** Wider than the rest of the site: a lesson is a place to work in, not a page to skim. */
const WIDE = "mx-auto w-[min(100%-2.5rem,90rem)]";

const TABS = [
  ["mentor", MessageCircle],
  ["notes", NotebookPen],
  ["sources", Library],
] as const;
type Tab = (typeof TABS)[number][0];

const PATH_KEY = "athar.lesson.path";

/**
 * One lesson, as a place to work: the path of the course on one side, the lesson with its
 * figure, its exercise and its quiz in the middle, the mentor, the notes and the sources beside it.
 */
export function LessonPlayer({ lesson, startAt }: { lesson: LessonPage; startAt: number }) {
  const { t, tx, locale } = useT();
  const { user } = useAuth();
  const toast = useToast();
  const env = lesson.course.craft?.environment ?? HOUSE;
  const course = lesson.course;
  const back = lessonHref(course.slug, lesson.slug);
  const [done, setDone] = useState(lesson.progress?.completed ?? false);
  const [finished, setFinished] = useState(
    () => new Set(course.lessons.filter((item) => item.done).map((item) => item.id)),
  );
  const [percent, setPercent] = useState<number | null>(null);
  /** null until the browser has said how wide it is: until then the style sheet decides */
  const [path, setPath] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>("mentor");
  const [busy, setBusy] = useState(false);
  const control = useRef<PlayerControl | null>(null);
  const opened = useRef<string | null>(null);
  const signedIn = Boolean(user);
  const playable = Boolean(lesson.video?.src);

  useEffect(() => {
    let wish: string | null = null;
    try {
      wish = localStorage.getItem(PATH_KEY);
    } catch {
      // no storage: the width of the screen decides
    }
    setPath(wish === "1" ? true : wish === "0" ? false : window.matchMedia("(min-width: 80rem)").matches);
  }, []);

  // opening a lesson is what makes it "the lesson I was in": the course page sends the learner back here
  useEffect(() => {
    if (!signedIn || opened.current === lesson.id) return;
    opened.current = lesson.id;
    api.post(`/lessons/${lesson.id}/progress`, {}).catch(() => undefined);
  }, [signedIn, lesson.id]);

  const togglePath = () => {
    const next = !path;
    setPath(next);
    try {
      localStorage.setItem(PATH_KEY, next ? "1" : "0");
    } catch {
      // the choice then lasts as long as the page
    }
  };
  const settle = (coursePercent: number | null, earned: string[]) => {
    setDone(true);
    setFinished((before) => new Set(before).add(lesson.id));
    setPercent(coursePercent);
    earned.forEach((code) => toast(t("achievement.earned", { name: tx(`achievement.${code}`, code) })));
  };
  const marked = (result: QuizResult) => {
    if (result.passed) settle(result.course_percent, []);
    else if (result.course_percent != null) setPercent(result.course_percent);
  };
  const finish = async () => {
    setBusy(true);
    try {
      const answer = await api.post<{ completed: boolean; course_percent: number; earned: string[] }>(
        `/lessons/${lesson.id}/progress`,
        { completed: true },
      );
      if (answer.completed) settle(answer.course_percent, answer.earned);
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
  const seek = playable ? (seconds: number) => control.current?.seek(seconds) : undefined;
  const keepTime = signedIn
    ? (seconds: number) => {
        api.post(`/lessons/${lesson.id}/progress`, { playback_seconds: Math.floor(seconds) }).catch(() => undefined);
      }
    : undefined;
  const tabKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = TABS.findIndex(([name]) => name === tab);
    const step = document.documentElement.dir === "rtl" ? -1 : 1;
    const to =
      event.key === "ArrowRight"
        ? at + step
        : event.key === "ArrowLeft"
          ? at - step
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? TABS.length - 1
              : -1;
    if (to < 0 && event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = TABS[(to + TABS.length) % TABS.length][0];
    setTab(next);
    document.getElementById(`lesson-tab-${next}`)?.focus();
  };

  const courseDone = course.lessons.every((item) => finished.has(item.id));
  // the server's figure when it has just answered; otherwise the same sum, from the lessons this page knows are finished
  const share = percent ?? (course.lessons.length ? (100 * finished.size) / course.lessons.length : 0);
  const language = tx(`learn.language.${lesson.served_language}`, lesson.served_language.toUpperCase());
  const sources =
    lesson.video && !lesson.citations.some((source) => source.id === lesson.video!.source.id)
      ? [lesson.video.source, ...lesson.citations]
      : lesson.citations;
  const label = {
    mentor: t("learn.lesson.mentor"),
    notes: t("learn.lesson.notes"),
    sources: t("learn.lesson.sources"),
  };
  const shown = path !== false;

  return (
    <TongueScope language={lesson.served_language}>
      {/* ---------------------------------------------------------------- where we are */}
      <EnvPanel env={env} strength={0.2} className="border-b border-line">
        <div className={cx(WIDE, "py-7")}>
          <div className="[&_a]:text-[#F5EFE4]/80 [&_nav]:text-[#F5EFE4]/60 [&_span[aria-current]]:text-[#F5EFE4]">
            <Crumbs
              label={t("nav.crumbs")}
              items={[
                { href: "/courses", label: t("nav.courses") },
                { href: `/courses/${course.slug}`, label: course.title },
                { label: lesson.title },
              ]}
            />
          </div>
          <div className="mt-6 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <span className="font-semibold">
                  {t("learn.lesson.position", { a: lesson.position, b: lesson.total })}
                </span>
                <span className="inline-flex items-center gap-1.5 opacity-75">
                  <Clock size={14} aria-hidden="true" />
                  {t("unit.min", { n: lesson.minutes })}
                </span>
                {done && (
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <CircleCheck size={15} aria-hidden="true" />
                    {t("learn.lesson.finished")}
                  </span>
                )}
              </p>
              <h1 className="mt-2 text-[clamp(1.9rem,3.6vw,2.9rem)]">
                <Said>{lesson.title}</Said>
              </h1>
              <p className="mt-2 max-w-[60ch] text-lg opacity-85">
                <Said>{lesson.summary}</Said>
              </p>
            </div>
            <SaveButton kind="lesson" id={lesson.id} initial={lesson.bookmarked} back={back} />
          </div>
          {/* the course as a line: one stroke per lesson */}
          <ol className="mt-7 flex gap-1.5" aria-label={t("learn.lesson.path")}>
            {course.lessons.map((item, i) => {
              const here = item.id === lesson.id;
              const name =
                t("learn.lesson.step", { n: i + 1, title: item.title }) +
                (finished.has(item.id) ? ` (${t("learn.lesson.done")})` : here ? ` (${t("learn.lesson.here")})` : "");
              return (
                <li key={item.id} className="flex-1">
                  <Link
                    href={lessonHref(course.slug, item.slug)}
                    title={name}
                    aria-label={name}
                    aria-current={here ? "page" : undefined}
                    className="block py-1.5"
                  >
                    <span
                      className={cx("block", here ? "h-2.5 -translate-y-0.5" : "h-1.5")}
                      style={{
                        background: finished.has(item.id) ? env.accent2 : here ? "#F5EFE4" : "rgb(245 239 228 / 0.24)",
                      }}
                    />
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      </EnvPanel>

      {/* ---------------------------------------------------------------- the workspace */}
      <div
        className={cx(
          WIDE,
          "grid gap-x-10 gap-y-8 py-7 lg:grid-cols-[minmax(0,1fr)_23rem]",
          shown && "xl:grid-cols-[15rem_minmax(0,1fr)_23rem]",
        )}
      >
        <div className="flex flex-wrap items-center gap-3 lg:col-span-2 xl:col-span-3">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-expanded={path ?? undefined}
            aria-controls="lesson-path"
            onClick={togglePath}
          >
            {path ? (
              <PanelLeftClose size={15} aria-hidden="true" className="rtl:-scale-x-100" />
            ) : (
              <PanelLeftOpen size={15} aria-hidden="true" className="rtl:-scale-x-100" />
            )}
            {t(path ? "learn.lesson.hidePath" : "learn.lesson.showPath")}
          </button>
          {/* on a narrow screen the mentor sits under the lesson: this is the way down to it */}
          <span className="lg:hidden">
            <a href="#lesson-panel" className="btn btn-ghost btn-sm">
              <MessageCircle size={15} aria-hidden="true" />
              {t("learn.lesson.toPanel")}
            </a>
          </span>
        </div>

        <nav
          id="lesson-path"
          aria-label={t("learn.lesson.path")}
          className={cx(
            "lg:col-span-2 xl:col-span-1 xl:sticky xl:top-[5.25rem] xl:self-start",
            path === null ? "hidden xl:block" : path ? "block" : "hidden",
          )}
        >
          <p className="eyebrow">
            <Said>{course.title}</Said>
          </p>
          <ol className="mt-3 border-b border-line">
            {course.lessons.map((item, i) => {
              const here = item.id === lesson.id;
              const over = finished.has(item.id);
              return (
                <li key={item.id} className="border-t border-line">
                  <Link
                    href={lessonHref(course.slug, item.slug)}
                    aria-current={here ? "page" : undefined}
                    className={cx(
                      "flex gap-3 border-s-[3px] px-2.5 py-2.5 text-[0.95rem] leading-snug hover:bg-[var(--raise)]",
                      here ? "border-s-[var(--env-accent)] bg-[var(--raise)] font-semibold" : "border-s-transparent",
                    )}
                  >
                    <span
                      className={cx(
                        "grid h-6 w-6 shrink-0 place-items-center text-xs font-semibold tabular-nums",
                        over && "bg-[var(--env-accent)] text-white",
                      )}
                      style={
                        over ? undefined : { background: "color-mix(in srgb, var(--env-accent) 14%, transparent)" }
                      }
                    >
                      {over ? <Check size={14} aria-hidden="true" /> : i + 1}
                    </span>
                    <span>
                      <Said>{item.title}</Said>
                      {over && <span className="sr-only"> ({t("learn.lesson.done")})</span>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
          <Link
            href={`/courses/${course.slug}`}
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--env-text)] underline-offset-4 hover:underline"
          >
            <ArrowLeft size={14} aria-hidden="true" className="rtl:rotate-180" />
            {t("learn.lesson.backToCourse")}
          </Link>
        </nav>

        {/* ------------------------------------------------------------ the lesson */}
        <article className="min-w-0">
          <div className="mx-auto max-w-[50rem]">
            {lesson.served_language !== locale && (
              <div className="mb-7">
                <Notice>{t("learn.lesson.otherLanguage", { language })}</Notice>
              </div>
            )}
            {lesson.video && (
              <div className="mb-9">
                <VideoPlayer
                  video={lesson.video}
                  chapters={lesson.chapters}
                  title={lesson.title}
                  startAt={startAt}
                  resumeAt={lesson.progress?.playback_seconds ?? 0}
                  control={control}
                  onProgress={keepTime}
                />
              </div>
            )}
            <Blocks blocks={lesson.blocks} onSeek={seek} />

            {lesson.quiz_id && (
              <section id="quiz" aria-labelledby="quiz-title" className="mt-12 scroll-mt-24 border-t border-line pt-9">
                <h2 id="quiz-title" className="text-2xl">
                  {t("learn.quiz.title")}
                </h2>
                <div className="mt-2">
                  <LessonQuiz
                    quizId={lesson.quiz_id}
                    back={back}
                    passedBefore={lesson.progress?.quiz_passed === true}
                    onSeek={seek}
                    onMarked={marked}
                  />
                </div>
              </section>
            )}

            {/* what closes the lesson */}
            <div className="mt-10" aria-live="polite">
              {done ? (
                <div className="cut cut-lg p-6" style={{ background: "var(--env-deep)", color: "#F5EFE4" }}>
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <CircleCheck size={18} aria-hidden="true" />
                    {t("learn.lesson.finished")}
                  </p>
                  {courseDone ? (
                    <>
                      <p className="display mt-2 text-2xl">{t("learn.lesson.courseDone")}</p>
                      <p className="mt-2 max-w-[56ch] opacity-85">{t("learn.lesson.courseDoneBody")}</p>
                      <div className="mt-5 flex flex-wrap gap-3">
                        {lesson.workshop && (
                          <Link
                            href={`/workshops/${lesson.workshop.slug}`}
                            className="btn"
                            style={{ background: "#F5EFE4", borderColor: "#F5EFE4", color: "var(--env-deep)" }}
                          >
                            <Hammer size={16} aria-hidden="true" />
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
                  ) : (
                    <>
                      <p className="display mt-2 text-2xl">{t("learn.lesson.percent", { n: Math.round(share) })}</p>
                      {lesson.next && (
                        <Link
                          href={lessonHref(course.slug, lesson.next.slug)}
                          className="btn mt-5"
                          style={{ background: "#F5EFE4", borderColor: "#F5EFE4", color: "var(--env-deep)" }}
                        >
                          {t("learn.lesson.nextUp", { title: lesson.next.title })}
                          <ArrowRight size={16} aria-hidden="true" className="rtl:rotate-180" />
                        </Link>
                      )}
                    </>
                  )}
                </div>
              ) : !lesson.quiz_id ? (
                <div className="panel p-5">
                  {user ? (
                    <>
                      <button type="button" className="btn btn-env" disabled={busy} onClick={finish}>
                        <Check size={16} aria-hidden="true" />
                        {t("learn.lesson.finish")}
                      </button>
                      <p className="mt-3 text-sm text-muted">{t("learn.lesson.finishHelp")}</p>
                    </>
                  ) : (
                    <Link href={signInHref(back)} className="font-semibold underline underline-offset-4">
                      {t("learn.lesson.signInFinish")}
                    </Link>
                  )}
                </div>
              ) : null}
            </div>

            <nav
              className="mt-10 grid gap-3 border-t border-line pt-6 sm:grid-cols-2"
              aria-label={t("learn.lesson.path")}
            >
              {lesson.previous ? (
                <Link
                  href={lessonHref(course.slug, lesson.previous.slug)}
                  className="group border border-line p-4 hover:border-fg"
                >
                  <span className="flex items-center gap-1.5 text-sm text-muted">
                    <ArrowLeft size={14} aria-hidden="true" className="rtl:rotate-180" />
                    {t("learn.lesson.previous")}
                  </span>
                  <span className="display mt-1 block text-lg">
                    <Said>{lesson.previous.title}</Said>
                  </span>
                </Link>
              ) : (
                <span className="hidden sm:block" />
              )}
              {lesson.next ? (
                <Link
                  href={lessonHref(course.slug, lesson.next.slug)}
                  className="group border border-line p-4 text-end hover:border-fg"
                >
                  <span className="flex items-center justify-end gap-1.5 text-sm text-muted">
                    {t("learn.lesson.next")}
                    <ArrowRight size={14} aria-hidden="true" className="rtl:rotate-180" />
                  </span>
                  <span className="display mt-1 block text-lg">
                    <Said>{lesson.next.title}</Said>
                  </span>
                </Link>
              ) : (
                <Link
                  href={`/courses/${course.slug}`}
                  className="group border border-line p-4 text-end hover:border-fg"
                >
                  <span className="flex items-center justify-end gap-1.5 text-sm text-muted">
                    {t("learn.lesson.backToCourse")}
                    <ArrowRight size={14} aria-hidden="true" className="rtl:rotate-180" />
                  </span>
                  <span className="display mt-1 block text-lg">
                    <Said>{course.title}</Said>
                  </span>
                </Link>
              )}
            </nav>
          </div>
        </article>

        {/* ------------------------------------------------------------ beside the lesson */}
        <aside
          id="lesson-panel"
          aria-label={t("learn.lesson.panel")}
          className="panel scroll-mt-20 lg:sticky lg:top-[5.25rem] lg:flex lg:max-h-[calc(100dvh-6.5rem)] lg:flex-col lg:self-start"
        >
          <div
            role="tablist"
            aria-label={t("learn.lesson.panel")}
            className="flex shrink-0 border-b border-line"
            onKeyDown={tabKeys}
          >
            {TABS.map(([name, Icon]) => (
              <button
                key={name}
                type="button"
                role="tab"
                id={`lesson-tab-${name}`}
                aria-selected={tab === name}
                aria-controls={`lesson-pane-${name}`}
                tabIndex={tab === name ? 0 : -1}
                onClick={() => setTab(name)}
                className={cx(
                  "flex flex-1 items-center justify-center gap-1.5 border-b-[3px] px-2 py-3 text-sm font-semibold",
                  tab === name ? "border-b-[var(--env-accent)]" : "border-b-transparent text-muted hover:text-fg",
                )}
              >
                <Icon size={15} aria-hidden="true" />
                {label[name]}
              </button>
            ))}
          </div>
          <div
            role="tabpanel"
            id="lesson-pane-mentor"
            aria-labelledby="lesson-tab-mentor"
            hidden={tab !== "mentor"}
            className={cx("min-h-0 flex-1 flex-col p-4", tab === "mentor" && "flex")}
          >
            <Mentor
              lessonId={lesson.id}
              courseSlug={course.slug}
              craftSlug={course.craft?.slug}
              back={back}
              onSeek={seek}
            />
          </div>
          <div
            role="tabpanel"
            id="lesson-pane-notes"
            aria-labelledby="lesson-tab-notes"
            hidden={tab !== "notes"}
            className="min-h-0 flex-1 p-4 lg:overflow-y-auto"
          >
            <LessonNotes
              lessonId={lesson.id}
              back={back}
              now={playable ? () => control.current?.now() ?? 0 : undefined}
              onSeek={seek}
            />
          </div>
          <div
            role="tabpanel"
            id="lesson-pane-sources"
            aria-labelledby="lesson-tab-sources"
            hidden={tab !== "sources"}
            className="min-h-0 flex-1 p-4 lg:overflow-y-auto"
          >
            <p className="mb-4 text-sm text-muted">{t("learn.source.intro")}</p>
            <SourceList sources={sources} dense />
          </div>
        </aside>
      </div>
    </TongueScope>
  );
}

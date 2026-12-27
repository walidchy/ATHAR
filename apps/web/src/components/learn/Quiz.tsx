"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/Button";
import { Figure } from "@/components/figures";
import { Marking, QuestionField } from "@/components/learn/QuestionField";
import { useTongue } from "@/components/learn/tongue";
import { useToast } from "@/components/Providers";
import { StarMark } from "@/components/space/StarMark";
import { Notice, Spinner } from "@/components/ui";
import { useT } from "@/i18n/client";
import { api, ApiError, useApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { signInHref } from "@/lib/door";
import { cx } from "@/lib/format";
import { blank, ready, restored, type Answer, type Question, type Quiz, type QuizResult } from "@/lib/learn";

const stashKey = (quiz: string) => `athar.quiz.${quiz}`;

function stash(quiz: string, answers: Record<string, Answer> | null) {
  try {
    if (answers) sessionStorage.setItem(stashKey(quiz), JSON.stringify(answers));
    else sessionStorage.removeItem(stashKey(quiz));
  } catch {
    // a browser that refuses storage only loses the comfort of finding its answers again
  }
}

function taken(quiz: string): string | null {
  try {
    return sessionStorage.getItem(stashKey(quiz));
  } catch {
    return null;
  }
}

/**
 * The quiz that closes a lesson. Anyone may read and answer it; the marking is done by the
 * server for a signed-in learner, and passing it is what finishes the lesson.
 */
export function LessonQuiz({
  quizId,
  back,
  passedBefore,
  onSeek,
  onMarked,
}: {
  quizId: string;
  /** the page to come back to after signing in */
  back: string;
  passedBefore: boolean;
  /** given when the lesson has a recording: a marked answer can then point into it */
  onSeek?: (seconds: number) => void;
  onMarked: (result: QuizResult) => void;
}) {
  const { t, tx } = useT();
  const written = useTongue();
  const { user } = useAuth();
  const toast = useToast();
  const { data: quiz, error, loading, reload } = useApi<Quiz>(`/quizzes/${quizId}`);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [best, setBest] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  /** asked for the marks before every question had its answer */
  const [pressed, setPressed] = useState(false);
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const begun = useRef<string | null>(null);
  const verdict = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);

  // the first time the quiz arrives: an empty sheet, or the answers put aside before signing in
  useEffect(() => {
    if (!quiz || begun.current === quiz.id) return;
    begun.current = quiz.id;
    const kept = restored(taken(quiz.id), quiz.questions);
    setAnswers(Object.fromEntries(quiz.questions.map((q) => [q.id, kept[q.id] ?? blank(q)])));
    setBest(quiz.best_score);
  }, [quiz]);

  useEffect(() => {
    if (result) verdict.current?.focus();
  }, [result]);

  if (loading && !quiz) return <Spinner label={t("state.loading")} />;
  if (error || !quiz) {
    return (
      <Notice
        tone="warn"
        title={t("learn.quiz.failedLoad")}
        action={
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void reload()}>
            {t("action.retry")}
          </button>
        }
      />
    );
  }

  const answer = (question: Question, value: Answer) => {
    const next = { ...answers, [question.id]: value };
    setAnswers(next);
    stash(quiz.id, next);
  };
  const open = quiz.questions.filter((question) => !ready(question, answers[question.id]));
  const marks = new Map(result?.results.map((mark) => [mark.question_id, mark]));

  const goTo = (question: number) =>
    list.current?.children[question]?.querySelector<HTMLElement>("input, select, :scope li button:enabled")?.focus();

  const submit = async () => {
    if (busy) return;
    if (open.length > 0) {
      // the button says what is missing and leads to it, instead of only refusing
      setPressed(true);
      goTo(quiz.questions.indexOf(open[0]));
      return;
    }
    setBusy(true);
    try {
      const marked = await api.post<QuizResult>(`/quizzes/${quiz.id}/submit`, { answers });
      setResult(marked);
      setPressed(false);
      setBest((before) => Math.max(before ?? 0, marked.score));
      stash(quiz.id, null);
      marked.earned.forEach((code) => toast(t("achievement.earned", { name: tx(`achievement.${code}`, code) })));
      onMarked(marked);
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      toast(status === 401 ? t("state.signInNeeded") : status === 429 ? t("state.tooMany") : t("state.failed"), "warn");
    } finally {
      setBusy(false);
    }
  };
  const again = () => {
    // drawn at once, so that the first question can take the focus from the button that goes away
    flushSync(() => {
      setResult(null);
      setAnswers(Object.fromEntries(quiz.questions.map((q) => [q.id, blank(q)])));
    });
    goTo(0);
  };

  return (
    <div>
      <p className="mt-2 flex flex-wrap gap-x-5 text-muted">
        {t("learn.quiz.intro", { pass: quiz.passing_score })}
        {best != null && <span className="font-semibold text-fg">{t("learn.quiz.best", { n: Math.round(best) })}</span>}
      </p>
      {passedBefore && !result && (
        <p className="notice notice-ok mt-5 items-center text-ui">
          <StarMark state="laid" size={30} />
          {t("learn.quiz.alreadyPassed")}
        </p>
      )}

      {result && (
        <div
          ref={verdict}
          tabIndex={-1}
          role="status"
          className={cx(
            "notice mt-6 flex-wrap items-center gap-x-4 gap-y-3",
            result.passed ? "notice-ok" : "notice-warn",
          )}
        >
          <StarMark state={result.passed ? "laid" : "begun"} size={52} className={cx(result.passed && "glazed")} />
          <div className="min-w-0 flex-1 basis-52">
            <p className="display text-xl">
              {result.passed
                ? t("learn.quiz.passed", { score: Math.round(result.score) })
                : t("learn.quiz.failed", { score: Math.round(result.score), pass: quiz.passing_score })}
            </p>
            <p className="mt-0.5 text-sm">{t("learn.quiz.count", { a: result.correct, b: result.total })}</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={again}>
            <RotateCcw size={15} aria-hidden="true" />
            {t("learn.quiz.again")}
          </button>
        </div>
      )}

      {/* a question is a star of its own: its heart is set once it has an answer, and it is glazed when that is right */}
      <ol ref={list} className="starline starline-open mt-5">
        {quiz.questions.map((question, i) => {
          const mark = marks.get(question.id);
          const answered = ready(question, answers[question.id]);
          const title = `${quiz.id}-${i}`;
          return (
            <li key={question.id} className="starline-step">
              <StarMark
                state={mark ? (mark.correct ? "laid" : "pencil") : answered ? "begun" : "pencil"}
                className={cx(mark?.correct && "glazed")}
              />
              <div className="min-w-0">
                <h3 id={title} className="text-xl" {...written}>
                  {question.prompt}
                </h3>
                {question.figure && (
                  <div className="mt-2">
                    <button
                      type="button"
                      className="link text-sm text-envtext"
                      aria-expanded={Boolean(shown[question.id])}
                      onClick={() => setShown({ ...shown, [question.id]: !shown[question.id] })}
                    >
                      {t(shown[question.id] ? "learn.quiz.figureHide" : "learn.quiz.figure")}
                    </button>
                    {shown[question.id] && (
                      <div className="mt-3">
                        <Figure name={question.figure} />
                      </div>
                    )}
                  </div>
                )}
                <div className="mt-3">
                  <QuestionField
                    question={question}
                    labelledBy={title}
                    answer={answers[question.id] ?? blank(question)}
                    onChange={(value) => answer(question, value)}
                    disabled={Boolean(result) || busy}
                  />
                </div>
                {mark && (
                  <div className="mt-4">
                    <Marking mark={mark} ordered={question.type === "order"} onSeek={onSeek} />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {!result &&
        (user ? (
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Button className="btn btn-env" busy={busy} onClick={() => void submit()}>
              {busy ? t("learn.quiz.marking") : t("learn.quiz.submit")}
            </Button>
            <p className={cx("text-sm", pressed ? "font-semibold text-warn" : "text-muted")} aria-live="polite">
              {open.length > 0 ? t("learn.quiz.incomplete", { n: open.length }) : ""}
            </p>
          </div>
        ) : (
          <div className="mt-6 max-w-[60ch]">
            <Link href={signInHref(`${back}#quiz`)} className="btn btn-env">
              {t("learn.quiz.signIn")}
            </Link>
            <p className="mt-3 text-sm text-muted">{t("learn.quiz.signInBody")}</p>
          </div>
        ))}
    </div>
  );
}

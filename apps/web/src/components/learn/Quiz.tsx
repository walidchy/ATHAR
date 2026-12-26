"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CircleCheck, CircleX, RotateCcw, Shapes } from "lucide-react";
import { Figure } from "@/components/figures";
import { Marking, QuestionField } from "@/components/learn/QuestionField";
import { useTongue } from "@/components/learn/tongue";
import { useToast } from "@/components/Providers";
import { Notice, Spinner } from "@/components/ui";
import { useT } from "@/i18n/client";
import { api, ApiError, useApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { signInHref } from "@/lib/door";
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
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const begun = useRef<string | null>(null);
  const verdict = useRef<HTMLDivElement>(null);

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
  const missing = quiz.questions.filter((q) => !ready(q, answers[q.id])).length;
  const marks = new Map(result?.results.map((mark) => [mark.question_id, mark]));

  const submit = async () => {
    setBusy(true);
    try {
      const marked = await api.post<QuizResult>(`/quizzes/${quiz.id}/submit`, { answers });
      setResult(marked);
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
    setResult(null);
    setAnswers(Object.fromEntries(quiz.questions.map((q) => [q.id, blank(q)])));
  };

  return (
    <div>
      <p className="text-muted">{t("learn.quiz.intro", { pass: quiz.passing_score })}</p>
      {best != null && <p className="mt-1 text-sm font-semibold">{t("learn.quiz.best", { n: Math.round(best) })}</p>}
      {passedBefore && !result && (
        <p className="mt-3 border-s-2 border-[var(--ok)] ps-3 text-sm">{t("learn.quiz.alreadyPassed")}</p>
      )}

      {result && (
        <div
          ref={verdict}
          tabIndex={-1}
          role="status"
          className="panel mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 p-4 outline-none"
          style={{ borderInlineStartWidth: 4, borderInlineStartColor: result.passed ? "var(--ok)" : "var(--warn)" }}
        >
          {result.passed ? (
            <CircleCheck size={26} aria-hidden="true" className="shrink-0" />
          ) : (
            <CircleX size={26} aria-hidden="true" className="shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <p className="display text-xl">
              {result.passed
                ? t("learn.quiz.passed", { score: Math.round(result.score) })
                : t("learn.quiz.failed", { score: Math.round(result.score), pass: quiz.passing_score })}
            </p>
            <p className="text-sm text-muted">{t("learn.quiz.count", { a: result.correct, b: result.total })}</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={again}>
            <RotateCcw size={15} aria-hidden="true" />
            {t("learn.quiz.again")}
          </button>
        </div>
      )}

      <ol className="mt-6 space-y-6">
        {quiz.questions.map((question, i) => {
          const mark = marks.get(question.id);
          return (
            <li key={question.id} className="panel p-5">
              <p className="eyebrow">{t("learn.quiz.question", { a: i + 1, b: quiz.questions.length })}</p>
              <p className="display mt-2 text-xl" {...written}>
                {question.prompt}
              </p>
              {question.figure && (
                <div className="mt-3">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--env-text)] underline-offset-4 hover:underline"
                    aria-expanded={Boolean(shown[question.id])}
                    onClick={() => setShown({ ...shown, [question.id]: !shown[question.id] })}
                  >
                    <Shapes size={15} aria-hidden="true" />
                    {t("learn.quiz.figure")}
                  </button>
                  {shown[question.id] && (
                    <div className="mt-3">
                      <Figure name={question.figure} />
                    </div>
                  )}
                </div>
              )}
              <div className="mt-4">
                <QuestionField
                  question={question}
                  answer={answers[question.id] ?? blank(question)}
                  onChange={(value) => answer(question, value)}
                  disabled={Boolean(result) || busy}
                />
              </div>
              {mark && (
                <div className="mt-4 border-t border-line pt-4">
                  <Marking mark={mark} ordered={question.type === "order"} onSeek={onSeek} />
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {!result && (
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
          {user ? (
            <>
              <button type="button" className="btn btn-env" disabled={busy || missing > 0} onClick={submit}>
                {busy ? t("learn.quiz.marking") : t("learn.quiz.submit")}
              </button>
              <p className="text-sm text-muted" aria-live="polite">
                {missing > 0 ? t("learn.quiz.incomplete", { n: missing }) : ""}
              </p>
            </>
          ) : (
            <div className="max-w-[60ch]">
              <Link href={signInHref(`${back}#quiz`)} className="btn btn-env">
                {t("learn.quiz.signIn")}
              </Link>
              <p className="mt-3 text-sm text-muted">{t("learn.quiz.signInBody")}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

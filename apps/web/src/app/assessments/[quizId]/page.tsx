"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

interface QuizOption {
  value_key: string;
  label: string;
}

interface QuizQuestion {
  id: string;
  question_type: string;
  prompt: string;
  options: QuizOption[];
}

interface QuizData {
  id: string;
  course_id: string;
  title: string;
  description: string;
  passing_score: number;
  questions: QuizQuestion[];
}

interface QuizResult {
  score_percent: number;
  passed: boolean;
  correct_count: number;
  total_questions: number;
  feedback: { question_id: string; is_correct: boolean; explanation: string }[];
}

export default function QuizPage() {
  const params = useParams<{ quizId: string }>();
  const { user } = useAuth();
  const { locale, t } = useI18n();
  const [quiz, setQuiz] = useState<QuizData | null>(null);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!params.quizId) return;
    let active = true;
    apiFetch<QuizData>(`/assessments/quizzes/${params.quizId}`)
      .then((data) => {
        if (active) setQuiz(data);
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.quizId]);

  const toggleMulti = (qid: string, val: string) => {
    const current = answers[qid];
    const cur = Array.isArray(current) ? current : [];
    const next = cur.includes(val) ? cur.filter((x) => x !== val) : [...cur, val];
    setAnswers((currentAnswers) => ({ ...currentAnswers, [qid]: next }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!user) {
      setError(t("assessment_signin_required"));
      return;
    }
    try {
      const r = await apiFetch<QuizResult>(`/assessments/quizzes/${params.quizId}/submit`, {
        method: "POST",
        body: JSON.stringify({ answers }),
      });
      setResult(r);
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : t("assessment_submit_error"));
    }
  };

  if (loading) {
    return <div className="mx-auto max-w-3xl px-4 py-16 text-sm text-[var(--athar-ink-muted)]">{t("assessment_loading")}</div>;
  }
  if (loadError || !quiz) {
    return (
      <div role="alert" className="mx-auto max-w-3xl px-4 py-16 text-sm text-[var(--athar-danger)]">
        {t("assessment_load_error")}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--athar-gold)]">
          {t("assessment_theoretical")}
        </p>
        <h1 className="text-3xl font-bold">{quiz.title}</h1>
        <p className="text-sm text-[var(--athar-ink-muted)]">
          {quiz.description} ({t("assessment_passing_score").replace(
            "{score}",
            new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(quiz.passing_score),
          )})
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-[var(--athar-danger)]/40 bg-[var(--athar-danger)]/10 p-3 text-xs text-[var(--athar-danger)]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {quiz.questions.map((q, idx) => {
          const fb = result?.feedback.find((f) => f.question_id === q.id);
          return (
            <div key={q.id} className="athar-card p-6 space-y-3">
              <p className="font-semibold text-sm">
                <span className="text-[var(--athar-atlas)] mr-2">Q{idx + 1}.</span> {q.prompt}
              </p>

              {q.question_type === "numeric" ? (
                <input
                  type="number"
                  step="any"
                  value={answers[q.id] ?? ""}
                  onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                  className="w-48 rounded-md border border-[var(--athar-border-strong)] bg-[var(--athar-bg)] px-3 py-2 text-sm"
                  placeholder={t("assessment_numeric_placeholder")}
                />
              ) : q.question_type === "multi_answer" ? (
                <div className="space-y-2">
                  {q.options.map((opt) => (
                    <label key={opt.value_key} className="flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Array.isArray(answers[q.id]) && answers[q.id].includes(opt.value_key)}
                        onChange={() => toggleMulti(q.id, opt.value_key)}
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  {q.options.map((opt) => (
                    <label key={opt.value_key} className="flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="radio"
                        name={q.id}
                        value={opt.value_key}
                        checked={answers[q.id] === opt.value_key}
                        onChange={() => setAnswers({ ...answers, [q.id]: opt.value_key })}
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              )}

              {fb && (
                <div className={`rounded-md p-3 text-xs flex gap-2 ${fb.is_correct ? "bg-[var(--athar-success)]/10 text-[var(--athar-success)]" : "bg-[var(--athar-danger)]/10 text-[var(--athar-danger)]"}`}>
                  {fb.is_correct ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <XCircle className="h-4 w-4 shrink-0" />}
                  <span>{fb.explanation}</span>
                </div>
              )}
            </div>
          );
        })}

        <button type="submit" className="athar-btn-primary rounded-lg px-6 py-2.5 text-sm font-semibold">
          {t("assessment_submit")}
        </button>
      </form>

      {result && (
        <div className="athar-card p-6 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">{result.passed ? t("assessment_passed") : t("assessment_keep_practicing")}</h2>
            <span className="font-mono text-2xl font-bold text-[var(--athar-atlas)]">
              {new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(result.score_percent)}%
            </span>
          </div>
          <p className="text-xs text-[var(--athar-ink-muted)]">
            {t("assessment_correct_count")
              .replace("{correct}", String(result.correct_count))
              .replace("{total}", String(result.total_questions))}{" "}
            {t("assessment_disclaimer")}
          </p>
          <Link href="/dashboard" className="inline-block text-xs font-semibold text-[var(--athar-atlas)] hover:underline pt-1">
            {t("assessment_dashboard_link")} →
          </Link>
        </div>
      )}
    </div>
  );
}

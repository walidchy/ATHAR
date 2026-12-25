"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Send, Sparkles, BookOpen, ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

type TutorMode = "explain" | "guide" | "example" | "quiz" | "review_mistake" | "find_source";

interface TutorCourse {
  id: string;
  title: string;
}

interface TutorCitation {
  source_title: string;
  chapter_title: string;
  score: number;
}

interface TutorResponse {
  conversation_id: string;
  content: string;
  ai_mode: string;
  grounding_status: string;
  citations: TutorCitation[];
}

interface TutorMessage {
  role: "user" | "assistant";
  mode?: TutorMode;
  content: string;
  ai_mode?: string;
  grounding_status?: string;
  citations?: TutorCitation[];
}

const MODES: { id: TutorMode; labelKey: string }[] = [
  { id: "explain", labelKey: "tutor_mode_explain" },
  { id: "guide", labelKey: "tutor_mode_guide" },
  { id: "example", labelKey: "tutor_mode_example" },
  { id: "quiz", labelKey: "tutor_mode_quiz" },
  { id: "review_mistake", labelKey: "tutor_mode_review_mistake" },
  { id: "find_source", labelKey: "tutor_mode_find_source" },
];

const GROUNDING_STATUS_KEYS: Record<string, string> = {
  grounded: "tutor_status_grounded",
  partial: "tutor_status_partial",
  ungrounded: "tutor_status_ungrounded",
  guarded: "tutor_status_guarded",
  provider_error: "tutor_status_provider_error",
};

export default function TutorPage() {
  const { user, loading } = useAuth();
  const { t } = useI18n();
  const [courses, setCourses] = useState<TutorCourse[]>([]);
  const [courseId, setCourseId] = useState("");
  const [mode, setMode] = useState<TutorMode>("explain");
  const [question, setQuestion] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [coursesLoadError, setCoursesLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<TutorCourse[]>("/courses")
      .then((list) => {
        if (!active) return;
        setCourses(list);
        if (list[0]) setCourseId(list[0].id);
      })
      .catch(() => {
        if (active) setCoursesLoadError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !user) return;
    setError("");
    const userMsg: TutorMessage = { role: "user", mode, content: question.trim() };
    setMessages((m) => [...m, userMsg]);
    setQuestion("");
    setBusy(true);
    try {
      const res = await apiFetch<TutorResponse>("/tutor/ask", {
        method: "POST",
        body: JSON.stringify({
          question: userMsg.content,
          course_id: courseId || null,
          conversation_id: conversationId,
          mode,
        }),
      });
      setConversationId(res.conversation_id);
      const assistantMessage: TutorMessage = { role: "assistant", ...res };
      setMessages((m) => [...m, assistantMessage]);
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : t("tutor_error"));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="mx-auto max-w-4xl px-4 py-16 text-sm text-[var(--athar-ink-muted)]">{t("tutor_loading")}</div>;
  }
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold">{t("tutor_signin_title")}</h1>
        <p className="text-sm text-[var(--athar-ink-muted)]">{t("tutor_signin_description")}</p>
        <Link href="/login" className="athar-btn-primary inline-block rounded-md px-5 py-2.5 text-sm font-semibold">
          {t("auth_sign_in")}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--athar-atlas)]">
          {t("tutor_grounded_partner")}
        </p>
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-[var(--athar-gold)]" /> ATHAR {t("nav_tutor")}
        </h1>
        <p className="text-xs text-[var(--athar-ink-muted)] flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--athar-atlas)]" />
          {t("tutor_grounding_notice")}
        </p>
      </div>

      <div className="athar-card p-4 flex flex-wrap items-center gap-3">
        <label className="text-xs font-medium flex items-center gap-2">
          <BookOpen className="h-3.5 w-3.5" /> {t("tutor_context")}
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="rounded-md border border-[var(--athar-border)] bg-[var(--athar-bg)] px-2.5 py-1.5 text-xs"
          >
            {courses.length === 0 ? (
              <option value="">{t("tutor_no_courses")}</option>
            ) : courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </label>
        {coursesLoadError && (
          <p role="alert" className="text-xs text-[var(--athar-danger)]">
            {t("tutor_courses_load_error")}
          </p>
        )}
        <div className="flex flex-wrap gap-1.5">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold border ${
                mode === m.id
                  ? "bg-[var(--athar-atlas)] text-white border-[var(--athar-atlas)]"
                  : "border-[var(--athar-border)] hover:bg-[var(--athar-surface-muted)]"
              }`}
            >
              {t(m.labelKey)}
            </button>
          ))}
        </div>
      </div>

      <div className="athar-card p-5 space-y-4 min-h-[360px] flex flex-col">
        <div className="flex-1 space-y-4 overflow-y-auto">
          {messages.length === 0 && (
            <div className="text-center py-12 text-sm text-[var(--athar-ink-muted)] space-y-2">
              <p>{t("tutor_try_asking")}</p>
              <p className="text-xs">“{t("tutor_example_star")}”</p>
              <p className="text-xs">“{t("tutor_example_area")}”</p>
            </div>
          )}
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`rounded-lg p-4 text-sm ${
                m.role === "user"
                  ? "ml-auto max-w-[85%] bg-[var(--athar-atlas)] text-[#FBF7F0]"
                  : "mr-auto max-w-[92%] bg-[var(--athar-surface-muted)] space-y-2"
              }`}
            >
              {m.role === "assistant" && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold text-[var(--athar-atlas)]">
                  <span>
                    {t("tutor_status")}{" "}
                    {m.grounding_status && GROUNDING_STATUS_KEYS[m.grounding_status]
                      ? t(GROUNDING_STATUS_KEYS[m.grounding_status])
                      : m.grounding_status}
                  </span>
                  <span>{t("tutor_engine")} {m.ai_mode}</span>
                </div>
              )}
              <p className="whitespace-pre-line leading-relaxed">{m.content}</p>
              {m.citations && m.citations.length > 0 && (
                <div className="border-t border-[var(--athar-border)] pt-2 space-y-1 text-[11px] text-[var(--athar-ink-muted)]">
                  <p className="font-semibold text-[var(--athar-ink)]">{t("tutor_source_references")}</p>
                  {m.citations.map((c, ci) => (
                    <p key={ci}>
                      [{ci + 1}] {c.source_title} — <em>{c.chapter_title}</em> ({t("tutor_score")}: {c.score})
                    </p>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {error && <p role="alert" className="text-xs text-[var(--athar-danger)]">{error}</p>}

        <form onSubmit={handleAsk} className="flex gap-2 border-t border-[var(--athar-border)] pt-3">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={t("tutor_placeholder")}
            className="flex-1 rounded-md border border-[var(--athar-border-strong)] bg-[var(--athar-bg)] px-3 py-2 text-sm"
          />
          <button disabled={busy} className="athar-btn-primary rounded-md px-4 py-2 text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-50">
            <Send className="h-4 w-4" /> {busy ? t("tutor_thinking") : t("tutor_ask")}
          </button>
        </form>
      </div>
    </div>
  );
}

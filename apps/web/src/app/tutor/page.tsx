"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Send, Sparkles, BookOpen, ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const MODES = [
  { id: "explain", label: "Explain" },
  { id: "guide", label: "Guide me" },
  { id: "example", label: "Give example" },
  { id: "quiz", label: "Quiz me" },
  { id: "review_mistake", label: "Review mistake" },
  { id: "find_source", label: "Find source" },
];

export default function TutorPage() {
  const { user, loading } = useAuth();
  const [courses, setCourses] = useState<any[]>([]);
  const [courseId, setCourseId] = useState("");
  const [mode, setMode] = useState("explain");
  const [question, setQuestion] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<any[]>("/courses").then((list) => {
      setCourses(list);
      if (list[0]) setCourseId(list[0].id);
    }).catch(() => {});
  }, []);

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !user) return;
    setError("");
    const userMsg = { role: "user", mode, content: question.trim() };
    setMessages((m) => [...m, userMsg]);
    setQuestion("");
    setBusy(true);
    try {
      const res = await apiFetch("/tutor/ask", {
        method: "POST",
        body: JSON.stringify({
          question: userMsg.content,
          course_id: courseId || null,
          conversation_id: conversationId,
          mode,
        }),
      });
      setConversationId(res.conversation_id);
      setMessages((m) => [...m, { role: "assistant", ...res }]);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="mx-auto max-w-4xl px-4 py-16 text-sm text-[var(--athar-ink-muted)]">Loading...</div>;
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold">Sign in to access ATHAR AI Tutor</h1>
        <p className="text-sm text-[var(--athar-ink-muted)]">Every answer is grounded in authorized course segments with verifiable citations.</p>
        <Link href="/login" className="athar-btn-primary inline-block rounded-md px-5 py-2.5 text-sm font-semibold">Sign in</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--athar-atlas)]">Grounded Study Partner</p>
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-[var(--athar-gold)]" /> ATHAR AI Tutor
        </h1>
        <p className="text-xs text-[var(--athar-ink-muted)] flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--athar-atlas)]" />
          Answers are strictly retrieved from authorized sources with prompt-injection guards.
        </p>
      </div>

      <div className="athar-card p-4 flex flex-wrap items-center gap-3">
        <label className="text-xs font-medium flex items-center gap-2">
          <BookOpen className="h-3.5 w-3.5" /> Context:
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="rounded-md border border-[var(--athar-border)] bg-[var(--athar-bg)] px-2.5 py-1.5 text-xs"
          >
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap gap-1.5">
          {MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold border ${
                mode === m.id
                  ? "bg-[var(--athar-atlas)] text-white border-[var(--athar-atlas)]"
                  : "border-[var(--athar-border)] hover:bg-[var(--athar-surface-muted)]"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="athar-card p-5 space-y-4 min-h-[360px] flex flex-col">
        <div className="flex-1 space-y-4 overflow-y-auto">
          {messages.length === 0 && (
            <div className="text-center py-12 text-sm text-[var(--athar-ink-muted)] space-y-2">
              <p>Try asking:</p>
              <p className="text-xs">“How is the Khatam eight-point star constructed?”</p>
              <p className="text-xs">“How do I calculate tabletop surface area?”</p>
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
                  <span>Status: {m.grounding_status}</span>
                  <span>Engine: {m.ai_mode}</span>
                </div>
              )}
              <p className="whitespace-pre-line leading-relaxed">{m.content}</p>
              {m.citations?.length > 0 && (
                <div className="border-t border-[var(--athar-border)] pt-2 space-y-1 text-[11px] text-[var(--athar-ink-muted)]">
                  <p className="font-semibold text-[var(--athar-ink)]">Source References:</p>
                  {m.citations.map((c: any, ci: number) => (
                    <p key={ci}>
                      [{ci + 1}] {c.source_title} — <em>{c.chapter_title}</em> (score: {c.score})
                    </p>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {error && <p className="text-xs text-[var(--athar-danger)]">{error}</p>}

        <form onSubmit={handleAsk} className="flex gap-2 border-t border-[var(--athar-border)] pt-3">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a grounded question about your craft..."
            className="flex-1 rounded-md border border-[var(--athar-border-strong)] bg-[var(--athar-bg)] px-3 py-2 text-sm"
          />
          <button disabled={busy} className="athar-btn-primary rounded-md px-4 py-2 text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-50">
            <Send className="h-4 w-4" /> {busy ? "Thinking..." : "Ask"}
          </button>
        </form>
      </div>
    </div>
  );
}

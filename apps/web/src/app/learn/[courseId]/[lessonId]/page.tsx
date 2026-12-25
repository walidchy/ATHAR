"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Bookmark,
  CheckCircle2,
  Hammer,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  BookOpen,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function CoursePlayerPage() {
  const params = useParams<{ courseId: string; lessonId: string }>();
  const { user } = useAuth();
  const [course, setCourse] = useState<any>(null);
  const [lesson, setLesson] = useState<any>(null);
  const [tab, setTab] = useState<"transcript" | "notes" | "tutor">("transcript");
  const [transcriptQuery, setTranscriptQuery] = useState("");
  const [noteText, setNoteText] = useState("");
  const [notes, setNotes] = useState<any[]>([]);
  const [tutorQ, setTutorQ] = useState("");
  const [tutorMode, setTutorMode] = useState("explain");
  const [tutorReply, setTutorReply] = useState<any>(null);
  const [tutorBusy, setTutorBusy] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!params.courseId || !params.lessonId) return;
    apiFetch(`/courses/${params.courseId}`).then(setCourse).catch(() => {});
    apiFetch(`/lessons/${params.lessonId}`).then((l) => {
      setLesson(l);
      setCompleted(Boolean(l.progress?.completed));
    }).catch(() => {});
    if (user) {
      apiFetch<any[]>(`/learning/notes?lesson_id=${params.lessonId}`).then(setNotes).catch(() => {});
    }
  }, [params.courseId, params.lessonId, user]);

  const markComplete = async () => {
    if (!user || !lesson) {
      setMsg("Sign in to persist lesson progress.");
      return;
    }
    try {
      const res = await apiFetch(`/learning/lessons/${lesson.id}/progress`, {
        method: "PUT",
        body: JSON.stringify({ completed: !completed }),
      });
      setCompleted(res.completed);
      setMsg(`Progress saved (${res.course_progress_percent}% course completed).`);
      apiFetch(`/courses/${params.courseId}`).then(setCourse).catch(() => {});
    } catch (e: any) {
      setMsg(e.message);
    }
  };

  const toggleBookmark = async () => {
    if (!user || !lesson) {
      setMsg("Sign in to bookmark lessons.");
      return;
    }
    const r = await apiFetch("/learning/bookmarks", {
      method: "POST",
      body: JSON.stringify({ item_type: "lesson", item_id: lesson.id, title: lesson.title }),
    });
    setMsg(r.status === "saved" ? "Lesson bookmarked." : "Bookmark removed.");
  };

  const saveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !lesson || !noteText.trim()) return;
    const n = await apiFetch("/learning/notes", {
      method: "POST",
      body: JSON.stringify({ lesson_id: lesson.id, content: noteText, timestamp_seconds: 0 }),
    });
    setNotes([n, ...notes]);
    setNoteText("");
  };

  const askTutor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !tutorQ.trim()) {
      setMsg("Sign in to use the grounded AI Tutor.");
      return;
    }
    setTutorBusy(true);
    try {
      const res = await apiFetch("/tutor/ask", {
        method: "POST",
        body: JSON.stringify({
          question: tutorQ,
          course_id: lesson?.course_id,
          lesson_id: lesson?.id,
          mode: tutorMode,
        }),
      });
      setTutorReply(res);
    } catch (err: any) {
      setMsg(err.message);
    } finally {
      setTutorBusy(false);
    }
  };

  if (!lesson || !course) {
    return <div className="mx-auto max-w-6xl px-4 py-16 text-sm text-[var(--athar-ink-muted)]">Loading course player...</div>;
  }

  const filteredTranscript = (lesson.transcript || []).filter((s: any) =>
    s.text.toLowerCase().includes(transcriptQuery.toLowerCase()) ||
    (s.chapter_title || "").toLowerCase().includes(transcriptQuery.toLowerCase())
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 grid gap-6 lg:grid-cols-12 items-start">
      {/* Sidebar Curriculum */}
      <aside className="lg:col-span-3 athar-card p-4 space-y-4">
        <div>
          <Link href={`/courses/${course.slug}`} className="text-xs text-[var(--athar-atlas)] hover:underline font-medium">
            ← {course.title}
          </Link>
          <p className="mt-1 text-[11px] text-[var(--athar-ink-muted)]">
            Course Progress: <strong>{course.progress_percent ?? 0}%</strong>
          </p>
          <div className="mt-1 h-1.5 w-full rounded-full bg-[var(--athar-surface-muted)] overflow-hidden">
            <div className="h-full bg-[var(--athar-atlas)] transition-all" style={{ width: `${course.progress_percent ?? 0}%` }} />
          </div>
        </div>
        {course.modules?.map((m: any) => (
          <div key={m.id} className="space-y-1.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--athar-ink-muted)]">{m.title}</h3>
            <ul className="space-y-1">
              {m.lessons.map((l: any) => (
                <li key={l.id}>
                  <Link
                    href={`/learn/${course.slug}/${l.id}`}
                    className={`flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-xs transition-colors ${
                      l.id === lesson.id
                        ? "bg-[var(--athar-atlas)] text-[#FBF7F0] font-semibold"
                        : "hover:bg-[var(--athar-surface-muted)]"
                    }`}
                  >
                    <span className="truncate">{l.title}</span>
                    {l.completed && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {course.quizzes?.[0] && (
          <Link href={`/assessments/${course.quizzes[0].id}`} className="athar-btn-accent block w-full rounded-md py-2 text-center text-xs font-semibold">
            Take Course Quiz
          </Link>
        )}
      </aside>

      {/* Main Content */}
      <section className="lg:col-span-6 space-y-5">
        <div className="athar-card p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold">{lesson.title}</h1>
              <p className="text-xs text-[var(--athar-ink-muted)] mt-1">{lesson.summary}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={toggleBookmark} className="athar-btn-outline rounded-md p-2" aria-label="Bookmark lesson">
                <Bookmark className="h-4 w-4" />
              </button>
              <button onClick={markComplete} className={`rounded-md px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 ${completed ? "bg-[var(--athar-success)] text-white" : "athar-btn-primary"}`}>
                <CheckCircle2 className="h-3.5 w-3.5" /> {completed ? "Completed" : "Mark Complete"}
              </button>
            </div>
          </div>

          {msg && <p className="text-xs text-[var(--athar-atlas)]">{msg}</p>}

          {/* Reference Player / Embedded View */}
          {lesson.video_embed_url ? (
            <div className="aspect-video w-full overflow-hidden rounded-lg border border-[var(--athar-border)]">
              <iframe src={lesson.video_embed_url} title={lesson.title} className="h-full w-full" allowFullScreen />
            </div>
          ) : (
            <div className="rounded-lg border border-[var(--athar-border)] bg-[var(--athar-charcoal)] p-6 text-[#F5EFE4] space-y-2">
              <p className="text-[11px] uppercase tracking-widest text-[#E8CBA1] flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5" /> Structured Text Lesson (Authorized Source)
              </p>
              <p className="text-sm text-[#D9CCB7] leading-relaxed">
                No external video embed is attached to this original ATHAR development fixture. Review the verified transcript segments, key concepts, and launch the interactive workshop to practice.
              </p>
            </div>
          )}

          {/* Lesson Body */}
          <div className="space-y-3 text-sm leading-relaxed text-[var(--athar-ink)] whitespace-pre-line">
            {lesson.content_markdown}
          </div>

          {/* Tools & Materials */}
          <div className="grid gap-3 sm:grid-cols-2 pt-3 border-t border-[var(--athar-border)] text-xs">
            <div>
              <h4 className="font-semibold mb-1.5">Tools</h4>
              <div className="flex flex-wrap gap-1.5">
                {(lesson.tools || []).map((t: string) => (
                  <span key={t} className="rounded bg-[var(--athar-surface-muted)] px-2 py-0.5">{t}</span>
                ))}
              </div>
            </div>
            <div>
              <h4 className="font-semibold mb-1.5">Materials</h4>
              <div className="flex flex-wrap gap-1.5">
                {(lesson.materials || []).map((m: string) => (
                  <span key={m} className="rounded bg-[var(--athar-surface-muted)] px-2 py-0.5">{m}</span>
                ))}
              </div>
            </div>
          </div>

          {lesson.safety_note && (
            <div className="rounded-md border border-[var(--athar-warning)]/40 bg-[var(--athar-warning)]/10 p-3 text-xs flex gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--athar-warning)] mt-0.5" />
              <span>{lesson.safety_note}</span>
            </div>
          )}

          {course.workshop_slug && (
            <Link
              href={`/workshops/${course.workshop_slug}`}
              className="athar-btn-accent inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold"
            >
              <Hammer className="h-3.5 w-3.5" /> Practice in {course.workshop_slug === "zellige-studio" ? "Zellige Studio" : "Woodworking Studio"}
            </Link>
          )}
        </div>
      </section>

      {/* Right Interactive Panel: Transcript / Notes / AI Tutor */}
      <aside className="lg:col-span-3 athar-card overflow-hidden">
        <div className="grid grid-cols-3 border-b border-[var(--athar-border)] text-xs font-semibold">
          {(["transcript", "tutor", "notes"] as const).map((k) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`py-2.5 capitalize transition-colors ${
                tab === k ? "bg-[var(--athar-atlas)] text-[#FBF7F0]" : "hover:bg-[var(--athar-surface-muted)]"
              }`}
            >
              {k === "tutor" ? "AI Tutor" : k}
            </button>
          ))}
        </div>

        <div className="p-4 space-y-3 max-h-[600px] overflow-y-auto">
          {tab === "transcript" && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-[var(--athar-ink-muted)]" />
                <input
                  value={transcriptQuery}
                  onChange={(e) => setTranscriptQuery(e.target.value)}
                  placeholder="Search transcript..."
                  className="w-full rounded-md border border-[var(--athar-border)] bg-[var(--athar-bg)] pl-8 pr-2.5 py-1.5 text-xs"
                />
              </div>
              {filteredTranscript.length === 0 ? (
                <p className="text-xs text-[var(--athar-ink-muted)]">No matching segments found.</p>
              ) : (
                filteredTranscript.map((s: any) => (
                  <div key={s.id} className="rounded-md bg-[var(--athar-surface-muted)] p-2.5 space-y-1 text-xs">
                    <div className="flex justify-between text-[10px] font-mono text-[var(--athar-atlas)]">
                      <span>{s.chapter_title}</span>
                      <span>{Math.floor(s.start_seconds / 60)}:{String(Math.floor(s.start_seconds % 60)).padStart(2, "0")}</span>
                    </div>
                    <p className="text-[var(--athar-ink-muted)] leading-relaxed">{s.text}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "notes" && (
            <div className="space-y-3">
              <form onSubmit={saveNote} className="space-y-2">
                <textarea
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  rows={3}
                  placeholder={user ? "Write a personal study note..." : "Sign in to save notes"}
                  className="w-full rounded-md border border-[var(--athar-border)] bg-[var(--athar-bg)] p-2 text-xs"
                />
                <button disabled={!user} className="athar-btn-primary w-full rounded-md py-1.5 text-xs font-semibold disabled:opacity-40">
                  Save Note
                </button>
              </form>
              <div className="space-y-2">
                {notes.map((n) => (
                  <div key={n.id} className="rounded-md bg-[var(--athar-surface-muted)] p-2.5 text-xs">{n.content}</div>
                ))}
              </div>
            </div>
          )}

          {tab === "tutor" && (
            <div className="space-y-3">
              <form onSubmit={askTutor} className="space-y-2">
                <select
                  value={tutorMode}
                  onChange={(e) => setTutorMode(e.target.value)}
                  className="w-full rounded-md border border-[var(--athar-border)] bg-[var(--athar-bg)] px-2 py-1.5 text-xs"
                >
                  <option value="explain">Mode: Explain</option>
                  <option value="guide">Mode: Guide me (hints)</option>
                  <option value="example">Mode: Give example</option>
                  <option value="quiz">Mode: Quiz me</option>
                  <option value="find_source">Mode: Find source</option>
                </select>
                <div className="flex gap-1.5">
                  <input
                    value={tutorQ}
                    onChange={(e) => setTutorQ(e.target.value)}
                    placeholder="Ask about this lesson..."
                    className="flex-1 rounded-md border border-[var(--athar-border)] bg-[var(--athar-bg)] px-2.5 py-1.5 text-xs"
                  />
                  <button disabled={tutorBusy} className="athar-btn-primary rounded-md px-2.5 py-1.5" aria-label="Send question">
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </div>
              </form>
              {tutorReply && (
                <div className="rounded-md bg-[var(--athar-surface-muted)] p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-[10px] font-semibold text-[var(--athar-atlas)]">
                    <span className="inline-flex items-center gap-1"><Sparkles className="h-3 w-3" /> {tutorReply.grounding_status}</span>
                    <span>{tutorReply.ai_mode}</span>
                  </div>
                  <p className="whitespace-pre-line leading-relaxed">{tutorReply.content}</p>
                  {tutorReply.citations?.length > 0 && (
                    <div className="border-t border-[var(--athar-border)] pt-2 space-y-1 text-[10px] text-[var(--athar-ink-muted)]">
                      <p className="font-semibold text-[var(--athar-ink)]">Citations:</p>
                      {tutorReply.citations.map((c: any, idx: number) => (
                        <p key={idx}>• {c.source_title} ({c.chapter_title})</p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

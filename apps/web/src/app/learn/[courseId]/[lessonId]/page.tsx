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
import { GROUNDING_STATUS_KEYS, useI18n } from "@/lib/i18n";

interface LessonTranscriptSegment {
  id: string;
  chapter_title: string;
  start_seconds: number;
  text: string;
}

interface PlayerCourse {
  slug: string;
  title: string;
  progress_percent: number | null;
  modules: {
    id: string;
    title: string;
    lessons: { id: string; title: string; completed: boolean }[];
  }[];
  quizzes: { id: string }[];
  workshop_slug: string | null;
}

interface PlayerLesson {
  id: string;
  course_id: string;
  title: string;
  summary: string;
  transcript: LessonTranscriptSegment[];
  progress: { completed: boolean; playback_seconds: number } | null;
  video_embed_url: string | null;
  content_markdown: string;
  tools: string[];
  materials: string[];
  safety_note: string | null;
}

interface StudyNote {
  id: string;
  content: string;
}

type NotesLoadState =
  | { userId: string; status: "success"; notes: StudyNote[] }
  | { userId: string; status: "error" };

interface TutorReply {
  grounding_status: string;
  ai_mode: string;
  content: string;
  citations: { source_title: string; chapter_title: string }[];
}

function messageFromError(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

export default function CoursePlayerPage() {
  const params = useParams<{ courseId: string; lessonId: string }>();
  const { user } = useAuth();
  const { locale, t } = useI18n();
  const [course, setCourse] = useState<PlayerCourse | null>(null);
  const [lesson, setLesson] = useState<PlayerLesson | null>(null);
  const [loadingPage, setLoadingPage] = useState(true);
  const [pageLoadError, setPageLoadError] = useState(false);
  const [tab, setTab] = useState<"transcript" | "notes" | "tutor">("transcript");
  const [transcriptQuery, setTranscriptQuery] = useState("");
  const [noteText, setNoteText] = useState("");
  const [notesState, setNotesState] = useState<NotesLoadState | null>(null);
  const [tutorQ, setTutorQ] = useState("");
  const [tutorMode, setTutorMode] = useState("explain");
  const [tutorReply, setTutorReply] = useState<TutorReply | null>(null);
  const [tutorBusy, setTutorBusy] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; isError: boolean } | null>(null);

  useEffect(() => {
    if (!params.courseId || !params.lessonId) return;
    let active = true;
    Promise.all([
      apiFetch<PlayerCourse>(`/courses/${params.courseId}`),
      apiFetch<PlayerLesson>(`/lessons/${params.lessonId}`),
    ])
      .then(([courseData, lessonData]) => {
        if (!active) return;
        setCourse(courseData);
        setLesson(lessonData);
        setCompleted(Boolean(lessonData.progress?.completed));
      })
      .catch(() => {
        if (active) setPageLoadError(true);
      })
      .finally(() => {
        if (active) setLoadingPage(false);
      });
    return () => {
      active = false;
    };
  }, [params.courseId, params.lessonId]);

  useEffect(() => {
    if (!user || !params.lessonId) return;
    let active = true;
    apiFetch<StudyNote[]>(`/learning/notes?lesson_id=${params.lessonId}`)
      .then((studyNotes) => {
        if (active) setNotesState({ userId: user.id, status: "success", notes: studyNotes });
      })
      .catch(() => {
        if (active) setNotesState({ userId: user.id, status: "error" });
      });
    return () => {
      active = false;
    };
  }, [params.lessonId, user]);

  const currentNotesState = notesState?.userId === user?.id ? notesState : null;
  const notes = currentNotesState?.status === "success" ? currentNotesState.notes : [];
  const showFeedback = (message: string, isError = false) => setFeedback({ message, isError });

  const markComplete = async () => {
    if (!user || !lesson) {
      showFeedback(t("player_signin_progress"), true);
      return;
    }
    try {
      const res = await apiFetch<{ completed: boolean; course_progress_percent: number }>(`/learning/lessons/${lesson.id}/progress`, {
        method: "PUT",
        body: JSON.stringify({ completed: !completed }),
      });
      setCompleted(res.completed);
      showFeedback(
        t("player_progress_saved").replace(
          "{percent}",
          new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(res.course_progress_percent),
        ),
      );
      try {
        setCourse(await apiFetch<PlayerCourse>(`/courses/${params.courseId}`));
      } catch {
        showFeedback(t("player_refresh_error"), true);
      }
    } catch (error: unknown) {
      showFeedback(messageFromError(error, t("player_progress_error")), true);
    }
  };

  const toggleBookmark = async () => {
    if (!user || !lesson) {
      showFeedback(t("player_signin_bookmark"), true);
      return;
    }
    try {
      const response = await apiFetch<{ status: "saved" | "removed" }>("/learning/bookmarks", {
        method: "POST",
        body: JSON.stringify({ item_type: "lesson", item_id: lesson.id, title: lesson.title }),
      });
      showFeedback(response.status === "saved" ? t("player_bookmark_saved") : t("player_bookmark_removed"));
    } catch (error: unknown) {
      showFeedback(messageFromError(error, t("player_bookmark_error")), true);
    }
  };

  const saveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !lesson || !noteText.trim()) return;
    try {
      const note = await apiFetch<StudyNote>("/learning/notes", {
        method: "POST",
        body: JSON.stringify({ lesson_id: lesson.id, content: noteText, timestamp_seconds: 0 }),
      });
      setNotesState((current) => ({
        userId: user.id,
        status: "success",
        notes: [
          note,
          ...(current?.userId === user.id && current.status === "success" ? current.notes : []),
        ],
      }));
      setNoteText("");
      showFeedback(t("player_note_saved"));
    } catch (error: unknown) {
      showFeedback(messageFromError(error, t("player_note_save_error")), true);
    }
  };

  const askTutor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !tutorQ.trim()) {
      showFeedback(t("player_signin_tutor"), true);
      return;
    }
    setTutorBusy(true);
    try {
      const res = await apiFetch<TutorReply>("/tutor/ask", {
        method: "POST",
        body: JSON.stringify({
          question: tutorQ,
          course_id: lesson?.course_id,
          lesson_id: lesson?.id,
          mode: tutorMode,
        }),
      });
      setTutorReply(res);
    } catch (error: unknown) {
      showFeedback(messageFromError(error, t("player_tutor_error")), true);
    } finally {
      setTutorBusy(false);
    }
  };

  if (loadingPage) {
    return <div className="mx-auto max-w-6xl px-4 py-16 text-sm text-[var(--athar-ink-muted)]">{t("player_loading")}</div>;
  }
  if (pageLoadError || !lesson || !course) {
    return (
      <div role="alert" className="mx-auto max-w-6xl px-4 py-16 text-sm text-[var(--athar-danger)]">
        {t("player_load_error")}
      </div>
    );
  }

  const filteredTranscript = lesson.transcript.filter((s) =>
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
            {t("player_course_progress")} <strong>{course.progress_percent ?? 0}%</strong>
          </p>
          <div className="mt-1 h-1.5 w-full rounded-full bg-[var(--athar-surface-muted)] overflow-hidden">
            <div className="h-full bg-[var(--athar-atlas)] transition-all" style={{ width: `${course.progress_percent ?? 0}%` }} />
          </div>
        </div>
        {course.modules.map((m) => (
          <div key={m.id} className="space-y-1.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--athar-ink-muted)]">{m.title}</h3>
            <ul className="space-y-1">
              {m.lessons.map((l) => (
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
            {t("player_take_quiz")}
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
              <button onClick={toggleBookmark} className="athar-btn-outline rounded-md p-2" aria-label={t("player_bookmark")}>
                <Bookmark className="h-4 w-4" />
              </button>
              <button onClick={markComplete} className={`rounded-md px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 ${completed ? "bg-[var(--athar-success)] text-white" : "athar-btn-primary"}`}>
                <CheckCircle2 className="h-3.5 w-3.5" /> {completed ? t("player_completed") : t("player_mark_complete")}
              </button>
            </div>
          </div>

          {feedback && (
            <p
              role={feedback.isError ? "alert" : "status"}
              className={`text-xs ${feedback.isError ? "text-[var(--athar-danger)]" : "text-[var(--athar-atlas)]"}`}
            >
              {feedback.message}
            </p>
          )}

          {/* Reference Player / Embedded View */}
          {lesson.video_embed_url ? (
            <div className="aspect-video w-full overflow-hidden rounded-lg border border-[var(--athar-border)]">
              <iframe src={lesson.video_embed_url} title={lesson.title} className="h-full w-full" allowFullScreen />
            </div>
          ) : (
            <div className="rounded-lg border border-[var(--athar-border)] bg-[var(--athar-charcoal)] p-6 text-[#F5EFE4] space-y-2">
              <p className="text-[11px] uppercase tracking-widest text-[#E8CBA1] flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5" /> {t("player_structured_title")}
              </p>
              <p className="text-sm text-[#D9CCB7] leading-relaxed">
                {t("player_video_fallback")}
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
              <h4 className="font-semibold mb-1.5">{t("player_tools")}</h4>
              <div className="flex flex-wrap gap-1.5">
                {lesson.tools.map((tool) => (
                  <span key={tool} className="rounded bg-[var(--athar-surface-muted)] px-2 py-0.5">{tool}</span>
                ))}
              </div>
            </div>
            <div>
              <h4 className="font-semibold mb-1.5">{t("player_materials")}</h4>
              <div className="flex flex-wrap gap-1.5">
                {lesson.materials.map((material) => (
                  <span key={material} className="rounded bg-[var(--athar-surface-muted)] px-2 py-0.5">{material}</span>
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
              <Hammer className="h-3.5 w-3.5" /> {course.workshop_slug === "zellige-studio"
                ? t("player_practice_zellige")
                : t("player_practice_woodworking")}
            </Link>
          )}
        </div>
      </section>

      {/* Right Interactive Panel: Transcript / Notes / AI Tutor */}
      <aside className="lg:col-span-3 athar-card overflow-hidden">
        <div className="grid grid-cols-3 border-b border-[var(--athar-border)] text-xs font-semibold">
          {([
            { id: "transcript", label: t("player_tab_transcript") },
            { id: "tutor", label: t("nav_tutor") },
            { id: "notes", label: t("player_tab_notes") },
          ] as const).map(({ id, label }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`py-2.5 capitalize transition-colors ${
                tab === id ? "bg-[var(--athar-atlas)] text-[#FBF7F0]" : "hover:bg-[var(--athar-surface-muted)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-4 space-y-3 max-h-[600px] overflow-y-auto">
          {tab === "transcript" && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="h-3.5 w-3.5 absolute start-2.5 top-2.5 text-[var(--athar-ink-muted)]" />
                <input
                  value={transcriptQuery}
                  onChange={(e) => setTranscriptQuery(e.target.value)}
                  placeholder={t("player_transcript_search")}
                  className="w-full rounded-md border border-[var(--athar-border)] bg-[var(--athar-bg)] ps-8 pe-2.5 py-1.5 text-xs"
                />
              </div>
              {filteredTranscript.length === 0 ? (
                <p className="text-xs text-[var(--athar-ink-muted)]">{t("player_no_transcript_results")}</p>
              ) : (
                filteredTranscript.map((s) => (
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
                  placeholder={user ? t("player_note_placeholder") : t("player_signin_notes")}
                  className="w-full rounded-md border border-[var(--athar-border)] bg-[var(--athar-bg)] p-2 text-xs"
                />
                <button disabled={!user} className="athar-btn-primary w-full rounded-md py-1.5 text-xs font-semibold disabled:opacity-40">
                  {t("player_save_note")}
                </button>
              </form>
              {currentNotesState?.status === "error" && (
                <p role="alert" className="text-xs text-[var(--athar-danger)]">{t("player_note_load_error")}</p>
              )}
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
                  <option value="explain">{t("player_mode")} {t("tutor_mode_explain")}</option>
                  <option value="guide">{t("player_mode")} {t("player_mode_guide_hints")}</option>
                  <option value="example">{t("player_mode")} {t("tutor_mode_example")}</option>
                  <option value="quiz">{t("player_mode")} {t("tutor_mode_quiz")}</option>
                  <option value="find_source">{t("player_mode")} {t("tutor_mode_find_source")}</option>
                </select>
                <div className="flex gap-1.5">
                  <input
                    value={tutorQ}
                    onChange={(e) => setTutorQ(e.target.value)}
                    placeholder={t("player_question_placeholder")}
                    className="flex-1 rounded-md border border-[var(--athar-border)] bg-[var(--athar-bg)] px-2.5 py-1.5 text-xs"
                  />
                  <button disabled={tutorBusy} className="athar-btn-primary rounded-md px-2.5 py-1.5" aria-label={t("player_send_question")}>
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </div>
              </form>
              {tutorReply && (
                <div className="rounded-md bg-[var(--athar-surface-muted)] p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-[10px] font-semibold text-[var(--athar-atlas)]">
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="h-3 w-3" /> {t("tutor_status")}{" "}
                      {GROUNDING_STATUS_KEYS[tutorReply.grounding_status]
                        ? t(GROUNDING_STATUS_KEYS[tutorReply.grounding_status])
                        : tutorReply.grounding_status}
                    </span>
                    <span>{tutorReply.ai_mode}</span>
                  </div>
                  <p className="whitespace-pre-line leading-relaxed">{tutorReply.content}</p>
                  {tutorReply.citations?.length > 0 && (
                    <div className="border-t border-[var(--athar-border)] pt-2 space-y-1 text-[10px] text-[var(--athar-ink-muted)]">
                      <p className="font-semibold text-[var(--athar-ink)]">{t("player_citations")}</p>
                      {tutorReply.citations.map((c, idx) => (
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

"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { Clock, Pencil, Trash2 } from "lucide-react";
import { useToast } from "@/components/Providers";
import { Spinner } from "@/components/ui";
import { useT } from "@/i18n/client";
import { api, useApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { signInHref } from "@/lib/door";
import { clock, formatDate } from "@/lib/format";
import { NOTE_MAX, type Note } from "@/lib/learn";

/**
 * A learner's own notes on one lesson. They live with the account, are read by nobody else,
 * and can point at a moment of the recording when the lesson has one.
 */
export function LessonNotes({
  lessonId,
  back,
  now,
  onSeek,
}: {
  lessonId: string;
  /** the page to come back to after signing in */
  back: string;
  /** the second the recording is at, when the lesson has one */
  now?: () => number;
  onSeek?: (seconds: number) => void;
}) {
  const { t, locale } = useT();
  const { user } = useAuth();
  const toast = useToast();
  const {
    data: notes,
    loading,
    error,
    reload,
    setData,
  } = useApi<Note[]>(user ? `/notes?lesson_id=${encodeURIComponent(lessonId)}` : null);
  const [text, setText] = useState("");
  const [stamp, setStamp] = useState<number | null>(null);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const field = useId();

  if (!user) {
    return (
      <div>
        <p className="font-semibold">{t("learn.notes.signIn")}</p>
        <p className="mt-1 text-sm text-muted">{t("learn.notes.signInBody")}</p>
        <Link href={signInHref(back)} className="btn btn-env btn-sm mt-4">
          {t("nav.signIn")}
        </Link>
      </div>
    );
  }

  const failed = () => toast(t("state.failed"), "warn");
  const add = async (event: FormEvent) => {
    event.preventDefault();
    const content = text.trim();
    if (!content) return;
    setBusy(true);
    try {
      const note = await api.post<Note>("/notes", {
        lesson_id: lessonId,
        content,
        ...(stamp != null ? { at_seconds: stamp } : {}),
      });
      // the same order as the server: notes tied to the recording first, by their moment
      setData([...(notes ?? []), note].sort((a, b) => (a.at_seconds ?? Infinity) - (b.at_seconds ?? Infinity)));
      setText("");
      setStamp(null);
      toast(t("learn.notes.saved"));
    } catch {
      failed();
    } finally {
      setBusy(false);
    }
  };
  const save = async () => {
    if (!editing || !editing.text.trim()) return;
    setBusy(true);
    try {
      const changed = await api.patch<Note>(`/notes/${editing.id}`, { content: editing.text.trim() });
      setData(
        (notes ?? []).map((note) =>
          note.id === changed.id ? { ...note, content: changed.content, updated_at: changed.updated_at } : note,
        ),
      );
      setEditing(null);
      toast(t("learn.notes.changed"));
    } catch {
      failed();
    } finally {
      setBusy(false);
    }
  };
  const remove = async (id: string) => {
    setBusy(true);
    try {
      await api.del(`/notes/${id}`);
      setData((notes ?? []).filter((note) => note.id !== id));
      setRemoving(null);
      toast(t("learn.notes.removed"));
    } catch {
      failed();
    } finally {
      setBusy(false);
    }
  };
  const left = NOTE_MAX - text.length;
  const moment = now ? Math.floor(now()) : 0;

  return (
    <div>
      <p className="text-sm text-muted">{t("learn.notes.intro")}</p>
      <form onSubmit={add} className="mt-4">
        <label className="label" htmlFor={field}>
          {t("learn.notes.label")}
        </label>
        <textarea
          id={field}
          className="field min-h-[6.5rem] resize-y"
          value={text}
          maxLength={NOTE_MAX}
          placeholder={t("learn.notes.placeholder")}
          onChange={(e) => setText(e.target.value)}
        />
        {left <= 200 && (
          <p className="mt-1 text-xs text-muted" aria-live="polite">
            {t("learn.notes.left", { n: left })}
          </p>
        )}
        {now && (
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="accent-[var(--env-accent)]"
              checked={stamp != null}
              onChange={(e) => setStamp(e.target.checked ? moment : null)}
            />
            {t("learn.notes.stamp", { time: clock(stamp ?? moment) })}
          </label>
        )}
        <button className="btn btn-env btn-sm mt-3" disabled={busy || !text.trim()}>
          {t("learn.notes.add")}
        </button>
      </form>

      <div className="mt-6" aria-live="polite">
        {loading && !notes && <Spinner label={t("state.loading")} />}
        {error && !notes && (
          <p className="text-sm">
            {t("state.failed")}{" "}
            <button type="button" className="font-semibold underline underline-offset-4" onClick={() => void reload()}>
              {t("action.retry")}
            </button>
          </p>
        )}
        {notes && notes.length === 0 && <p className="text-sm text-muted">{t("learn.notes.empty")}</p>}
        {notes && notes.length > 0 && (
          <ul className="space-y-3">
            {notes.map((note) => (
              <li key={note.id} className="border border-line p-3">
                {editing?.id === note.id ? (
                  <div>
                    <label className="sr-only" htmlFor={`${field}-${note.id}`}>
                      {t("learn.notes.editing")}
                    </label>
                    <textarea
                      id={`${field}-${note.id}`}
                      className="field min-h-[6rem] resize-y"
                      value={editing.text}
                      maxLength={NOTE_MAX}
                      autoFocus
                      onChange={(e) => setEditing({ id: note.id, text: e.target.value })}
                    />
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        className="btn btn-env btn-sm"
                        disabled={busy || !editing.text.trim()}
                        onClick={save}
                      >
                        {t("action.save")}
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(null)}>
                        {t("action.cancel")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="whitespace-pre-wrap [overflow-wrap:anywhere]" dir="auto">
                      {note.content}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      {note.at_seconds != null &&
                        (onSeek ? (
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 font-semibold text-[var(--env-text)] underline-offset-4 hover:underline"
                            onClick={() => onSeek(note.at_seconds!)}
                          >
                            <Clock size={13} aria-hidden="true" />
                            {t("learn.notes.at", { time: clock(note.at_seconds) })}
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <Clock size={13} aria-hidden="true" />
                            {t("learn.notes.at", { time: clock(note.at_seconds) })}
                          </span>
                        ))}
                      <span>{formatDate(note.updated_at, locale)}</span>
                      {removing === note.id ? (
                        <span className="ms-auto flex items-center gap-2 text-sm text-fg">
                          {t("learn.notes.confirm")}
                          <button
                            type="button"
                            className="font-semibold underline underline-offset-4"
                            disabled={busy}
                            onClick={() => void remove(note.id)}
                          >
                            {t("action.yes")}
                          </button>
                          <button
                            type="button"
                            className="font-semibold underline underline-offset-4"
                            onClick={() => setRemoving(null)}
                          >
                            {t("action.no")}
                          </button>
                        </span>
                      ) : (
                        <span className="ms-auto flex gap-1">
                          <button
                            type="button"
                            className="grid h-8 w-8 place-items-center hover:text-fg"
                            aria-label={`${t("action.edit")}: ${note.content.slice(0, 40)}`}
                            title={t("action.edit")}
                            onClick={() => {
                              setEditing({ id: note.id, text: note.content });
                              setRemoving(null);
                            }}
                          >
                            <Pencil size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="grid h-8 w-8 place-items-center hover:text-fg"
                            aria-label={`${t("action.delete")}: ${note.content.slice(0, 40)}`}
                            title={t("action.delete")}
                            onClick={() => setRemoving(note.id)}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        </span>
                      )}
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

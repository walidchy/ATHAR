"use client";

import Link from "next/link";
import { useId, useRef, useState, type FormEvent } from "react";
import { Clock, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/Button";
import { AskInRow, handOver, useAsking } from "@/components/form";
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
  const { asking: removing, ask, close } = useAsking<string>();
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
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
    if (busy) return;
    if (!content) {
      box.current?.focus();
      return;
    }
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
  const stopEditing = (id: string) => {
    handOver(`${field}-edit-${id}`);
    setEditing(null);
  };
  const save = async () => {
    if (!editing) return;
    if (!editing.text.trim()) return document.getElementById(`${field}-${editing.id}`)?.focus();
    setBusy(true);
    try {
      const changed = await api.patch<Note>(`/notes/${editing.id}`, { content: editing.text.trim() });
      setData(
        (notes ?? []).map((note) =>
          note.id === changed.id ? { ...note, content: changed.content, updated_at: changed.updated_at } : note,
        ),
      );
      stopEditing(editing.id);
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
      handOver(`${field}-rows`); // the row goes: the keyboard stays where it was, in the list or in what replaces it
      setData((notes ?? []).filter((note) => note.id !== id));
      close(true);
      toast(t("learn.notes.removed"));
    } catch {
      failed();
      close();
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
          ref={box}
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
              className="accent-env"
              checked={stamp != null}
              onChange={(e) => setStamp(e.target.checked ? moment : null)}
            />
            {t("learn.notes.stamp", { time: clock(stamp ?? moment) })}
          </label>
        )}
        <Button type="submit" className="btn btn-env btn-sm mt-3" busy={busy}>
          {t("learn.notes.add")}
        </Button>
      </form>

      <div className="mt-6" aria-live="polite">
        {loading && !notes && <Spinner label={t("state.loading")} />}
        {error && !notes && (
          <p className="text-sm">
            {t("state.failed")}{" "}
            <button type="button" className="link" onClick={() => void reload()}>
              {t("action.retry")}
            </button>
          </p>
        )}
        {notes && notes.length === 0 && (
          <p id={`${field}-rows`} tabIndex={-1} className="text-sm text-muted outline-none">
            {t("learn.notes.empty")}
          </p>
        )}
        {notes && notes.length > 0 && (
          <ul id={`${field}-rows`} tabIndex={-1} className="divide-y divide-line border-y border-line outline-none">
            {notes.map((note) => (
              <li key={note.id} className="py-3.5">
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
                      <Button className="btn btn-env btn-sm" busy={busy} onClick={save}>
                        {t("action.save")}
                      </Button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => stopEditing(note.id)}>
                        {t("action.cancel")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="written whitespace-pre-wrap [overflow-wrap:anywhere]" dir="auto">
                      {note.content}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      {note.at_seconds != null &&
                        (onSeek ? (
                          <button
                            type="button"
                            className="link gap-1 text-envtext"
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
                        <div className="w-full pt-1 text-fg">
                          <AskInRow
                            question={t("learn.notes.confirm")}
                            yes={t("action.delete")}
                            busy={busy}
                            onYes={() => void remove(note.id)}
                            onNo={() => close()}
                          />
                        </div>
                      ) : (
                        <span className="ms-auto flex gap-1">
                          <button
                            type="button"
                            id={`${field}-edit-${note.id}`}
                            className="tool tool-bare"
                            aria-label={`${t("action.edit")}: ${note.content.slice(0, 40)}`}
                            title={t("action.edit")}
                            onClick={() => {
                              close(true);
                              setEditing({ id: note.id, text: note.content });
                            }}
                          >
                            <Pencil size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            id={`${field}-remove-${note.id}`}
                            className="tool tool-bare"
                            aria-label={`${t("action.delete")}: ${note.content.slice(0, 40)}`}
                            title={t("action.delete")}
                            onClick={() => ask(note.id, `${field}-remove-${note.id}`)}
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

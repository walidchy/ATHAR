"use client";

import Link from "next/link";
import { useState } from "react";
import { Confirm, Field, Problem, useAsking, useTrouble } from "@/components/form";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { NOTE_MAX, NOTE_MIN, type ReviewLesson } from "@/lib/review";

type Move = "reopen" | "archive" | "restore";

/**
 * What can still be done to a lesson once it was decided on: open it, send it back to its
 * author, and, for an administrator, take it offline or put it back. Each is asked in place.
 */
export function Standing({
  lesson,
  onMoved,
  onBehind,
}: {
  lesson: ReviewLesson;
  onMoved: (move: Move) => void;
  onBehind: () => Promise<void>;
}) {
  const { t } = useT();
  const trouble = useTrouble();
  const { has } = useAuth();
  const { asking, ask, close } = useAsking<Move>();
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const published = lesson.status === "published";
  const admin = has("admin");
  // only a recording has an author to send it back to
  const mayReopen = published && lesson.source_id !== null;
  const mayRestore = admin && lesson.can_restore;
  if (!published && !mayRestore) return null;
  const unsaid = tried && note.trim().length < NOTE_MIN;

  const move = async (what: Move) => {
    if (busy) return;
    if (what === "reopen" && note.trim().length < NOTE_MIN) {
      setTried(true);
      document.getElementById("reopen-note")?.focus();
      return;
    }
    setBusy(true);
    setFailure("");
    try {
      await api.post(`/review/courses/${lesson.id}/${what}`, what === "reopen" ? { notes: note.trim() } : undefined);
      close(true);
      setBusy(false);
      onMoved(what);
    } catch (error) {
      setBusy(false);
      close();
      if (error instanceof ApiError && error.status === 409) await onBehind();
      else setFailure(trouble(error));
    }
  };

  return (
    <div>
      {asking === "reopen" ? (
        <Confirm
          id="reopen"
          title={t("review.desk.after.reopenTitle")}
          body={t("review.desk.after.reopenBody")}
          yes={t("review.desk.after.reopenYes")}
          no={t("review.desk.after.keep")}
          busy={busy}
          first="reopen-note"
          onYes={() => void move("reopen")}
          onNo={() => close()}
        >
          <Field
            id="reopen-note"
            label={t("review.desk.after.reopenNote")}
            help={t("review.desk.decide.notesHelp")}
            error={unsaid ? t("review.desk.decide.notesNeeded") : undefined}
          >
            <textarea
              id="reopen-note"
              className="field"
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={NOTE_MAX}
              dir="auto"
              aria-invalid={unsaid ? true : undefined}
              aria-describedby={unsaid ? "reopen-note-error" : "reopen-note-help"}
            />
          </Field>
        </Confirm>
      ) : asking === "archive" ? (
        <Confirm
          id="archive"
          title={t("review.desk.after.archiveTitle")}
          body={t("review.desk.after.archiveBody")}
          yes={t("review.desk.after.archive")}
          no={t("review.desk.after.keep")}
          busy={busy}
          onYes={() => void move("archive")}
          onNo={() => close()}
        />
      ) : asking === "restore" ? (
        <Confirm
          id="restore"
          tone="calm"
          title={t("review.desk.after.restoreTitle")}
          body={t("review.desk.after.restoreBody", { n: lesson.version ?? 0 })}
          yes={t("review.desk.after.restore")}
          no={t("review.desk.after.leave")}
          busy={busy}
          onYes={() => void move("restore")}
          onNo={() => close()}
        />
      ) : (
        <div className="flex flex-wrap gap-3">
          {published && (
            <Link href={`/courses/${lesson.slug}`} className="btn btn-env">
              {t("review.desk.after.open")}
            </Link>
          )}
          {mayReopen && (
            <button
              type="button"
              id="after-reopen"
              className="btn btn-ghost"
              onClick={() => ask("reopen", "after-reopen")}
            >
              {t("review.desk.after.reopen")}
            </button>
          )}
          {published && admin && (
            <button
              type="button"
              id="after-archive"
              className="btn btn-ghost"
              onClick={() => ask("archive", "after-archive")}
            >
              {t("review.desk.after.archive")}
            </button>
          )}
          {mayRestore && (
            <button
              type="button"
              id="after-restore"
              className="btn btn-env"
              onClick={() => ask("restore", "after-restore")}
            >
              {t("review.desk.after.restore")}
            </button>
          )}
        </div>
      )}
      <div className="mt-3 empty:hidden">
        <Problem id="standing-problem">{failure}</Problem>
      </div>
    </div>
  );
}

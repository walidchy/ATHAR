"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { focusSoon, handOver, Problem, useTrouble } from "@/components/form";
import type { PlayerControl } from "@/components/learn/VideoPlayer";
import { useToast } from "@/components/Providers";
import { BenchPlayer } from "@/components/record/BenchPlayer";
import { QuestionList } from "@/components/record/QuestionList";
import { RightsPanel } from "@/components/record/RightsPanel";
import { SendPanel } from "@/components/record/SendPanel";
import { StageList } from "@/components/record/StageList";
import { StandingMark } from "@/components/record/StandingMark";
import { StepsEditor } from "@/components/record/StepsEditor";
import { TakeBack } from "@/components/record/TakeBack";
import { WordsEditor } from "@/components/record/WordsEditor";
import { Sign } from "@/components/Sign";
import { Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import {
  isMoving,
  said,
  standingOf,
  wantsWords,
  type Allowable,
  type FormInfo,
  type Recording,
} from "@/lib/contribute";
import { apart, clock, cx, formatDate } from "@/lib/format";

/** how often the page asks the server again while the recording is being prepared */
const EVERY = 2000;

/**
 * One recording and everything its author does with it: watch the server prepare it, correct the
 * words and the steps beside the film, send the lesson to a reviewer, or take the recording back.
 */
export function Workbench({ initial, terms }: { initial: Recording; terms: FormInfo["terms"] }) {
  const { t, tx, locale } = useT();
  const trouble = useTrouble();
  const toast = useToast();
  const [recording, setRecording] = useState(initial);
  // an editor starts again from the server's version each time its number changes
  const [stamp, setStamp] = useState({ words: 0, steps: 0 });
  const [unsaved, setUnsaved] = useState({ words: false, steps: false });
  // the page is sent again when something was saved as it opened: that version is the one to correct,
  // unless corrections have already begun on this one
  const [served, setServed] = useState(initial);
  if (served !== initial) {
    setServed(initial);
    if (!unsaved.words && !unsaved.steps) {
      setRecording(initial);
      setStamp({ words: stamp.words + 1, steps: stamp.steps + 1 });
    }
  }
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  /** the permission its holder is being asked about, under "What you allowed" */
  const [allowing, setAllowing] = useState<Allowable | null>(null);
  const player = useRef<PlayerControl | null>(null);
  const [spoken, setSpoken] = useState(-1);

  const { id, job, rights, review } = recording;
  const standing = standingOf(recording);
  const working = isMoving(standing);
  const withdrawn = standing === "withdrawn";
  // kept and nothing more: no film to play, no words, no steps
  const open = !withdrawn && standing !== "held";
  const fixed = !recording.editable || working;
  const mayPrepare = recording.editable && !withdrawn && Boolean(rights?.allow_processing);
  // a written account has nothing to play: its work takes the page and its preparation sits above it
  const film = recording.kind !== "transcript";
  const aside = open && film;

  /** The server's version replaces everything on the page, corrections in progress included. */
  const refresh = useCallback((next: Recording) => {
    setRecording(next);
    setStamp((now) => ({ words: now.words + 1, steps: now.steps + 1 }));
    // what led here is often gone with the old version: the sentence that says what comes next has the keyboard
    handOver("bench-next");
  }, []);

  useEffect(() => {
    if (!working) return;
    const timer = window.setInterval(async () => {
      // a tab nobody looks at has no reason to ask
      if (document.visibilityState !== "visible") return;
      try {
        const next = await api.get<Recording>(`/contributions/${id}`);
        // while the server works the page only watches; what it finishes with is the version to correct
        if (isMoving(standingOf(next))) setRecording(next);
        else refresh(next);
      } catch {
        // the next turn asks again
      }
    }, EVERY);
    return () => window.clearInterval(timer);
  }, [working, id, refresh]);

  const leaving = unsaved.words || unsaved.steps;
  useEffect(() => {
    if (!leaving) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [leaving]);
  const wordsDirty = useCallback(
    (dirty: boolean) => setUnsaved((now) => (now.words === dirty ? now : { ...now, words: dirty })),
    [],
  );
  const stepsDirty = useCallback(
    (dirty: boolean) => setUnsaved((now) => (now.steps === dirty ? now : { ...now, steps: dirty })),
    [],
  );

  /** The page was behind the server: it is loaded again, and says so. */
  const conflict = async () => {
    try {
      refresh(await api.get<Recording>(`/contributions/${id}`));
      setFailure(t("record.bench.conflict"));
      focusSoon("bench-problem"); // it explains, at the top of the page, why the corrections below have changed
    } catch (error) {
      setFailure(trouble(error));
    }
  };

  const ask = async (what: "process" | "cancel", body?: { from_stage: "find_steps" }) => {
    if (busy) return;
    setBusy(true);
    setFailure("");
    try {
      refresh(await api.post<Recording>(`/contributions/${id}/${what}`, body));
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) await conflict();
      else setFailure(trouble(error));
    } finally {
      setBusy(false);
    }
  };

  const seek = recording.playback ? (seconds: number) => player.current?.seek(seconds) : undefined;
  const stages = job && (
    <StageList job={job}>
      {working &&
        (job.cancel_requested ? (
          <p role="status" className="text-sm text-muted">
            {t("record.bench.stopping")}
          </p>
        ) : (
          <Button className="btn btn-ghost btn-sm" busy={busy} onClick={() => void ask("cancel")}>
            {t("record.bench.cancel")}
          </Button>
        ))}
    </StageList>
  );
  const language = tx(`record.create.file.languages.${recording.language}`, recording.language.toUpperCase());
  const craft = recording.craft ? said(recording.craft.name, locale) : "";

  return (
    <>
      <header className="pb-8 pt-4">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <h1 className="title-page min-w-0">
            <bdi>{recording.title}</bdi>
          </h1>
          <StandingMark standing={standing} label={t(`record.standing.${standing}`)} className="mt-2" />
        </div>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-muted">
          {recording.craft &&
            (recording.craft.is_published ? (
              <Link href={`/crafts/${recording.craft.slug}`} className="link-name font-semibold text-fg">
                {craft}
              </Link>
            ) : (
              <span className="font-semibold text-fg">{craft}</span>
            ))}
          <span>{t("record.list.by", { name: apart(recording.creator) })}</span>
          <span>
            {t(`record.kind.${recording.kind}`)}
            {recording.duration_seconds > 0 && (
              <>
                {" "}
                <span className="tabular-nums" dir="ltr">
                  {clock(recording.duration_seconds)}
                </span>
              </>
            )}
          </span>
          <span>{t(film ? "record.bench.spoken" : "record.bench.written", { language })}</span>
          <span>{t("record.list.sent", { date: formatDate(recording.created_at, locale) })}</span>
        </p>
        <p id="bench-next" tabIndex={-1} aria-live="polite" className="mt-4 max-w-[62ch] text-lg outline-none">
          {t(`record.next.${standing}`)}
        </p>
        {recording.is_sample && (
          <p className="mt-3 flex max-w-[62ch] items-baseline gap-2.5 text-sm text-muted">
            <span className="chip shrink-0">{t("record.list.sample")}</span>
            <span>{t("record.list.sampleHelp")}</span>
          </p>
        )}

        <div className="mt-6 max-w-[46rem] space-y-4 empty:hidden">
          {standing === "failed" && job && (
            <Notice
              tone="warn"
              title={tx(`record.bench.errors.${job.error_code}`, t("record.bench.errors.internal"))}
              action={
                mayPrepare &&
                (wantsWords(recording) ? (
                  // trying again would stop at the same place: the way forward is the box for the words
                  <button
                    type="button"
                    className="btn btn-env btn-sm"
                    onClick={() => document.getElementById("typed")?.focus()}
                  >
                    {t("record.bench.typeWords")}
                  </button>
                ) : (
                  <Button className="btn btn-env btn-sm" busy={busy} onClick={() => void ask("process")}>
                    {t("record.bench.retry")}
                  </Button>
                ))
              }
            />
          )}
          {standing === "held" && rights?.is_yours && (
            <button type="button" className="btn btn-env" onClick={() => setAllowing("processing")}>
              {t("record.bench.allowDraft")}
            </button>
          )}
          {standing === "stopped" && mayPrepare && (
            <Button className="btn btn-env" busy={busy} onClick={() => void ask("process")}>
              {t("record.bench.start")}
            </Button>
          )}
          {review && (
            <section aria-labelledby="review-title" className={cx("notice", standing === "back" && "notice-warn")}>
              <Sign tone={standing === "back" ? "warn" : "info"} className="notice-sign" />
              <div className="min-w-0">
                <h2 id="review-title" className="text-lg">
                  {t("record.bench.review.title")}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {t(`record.bench.review.${review.decision}`, { date: formatDate(review.at, locale) })}
                </p>
                <p className="written mt-3 whitespace-pre-line" dir="auto">
                  {review.notes.trim() || t("record.bench.review.none")}
                </p>
              </div>
            </section>
          )}
          {open && recording.craft && !recording.craft.is_published && (
            <Notice>{t("record.bench.craftHidden", { name: craft })}</Notice>
          )}
          {standing === "published" && recording.course && (
            <Link href={`/courses/${recording.course.slug}`} className="btn btn-env">
              {t("record.bench.openLesson")}
            </Link>
          )}
          {(standing === "published" || standing === "closed") && (
            <p className="text-sm text-muted">{t("record.bench.locked")}</p>
          )}
          <Problem id="bench-problem">{failure}</Problem>
        </div>
      </header>

      <div
        className={cx(
          "grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-8",
          aside && "lg:grid-cols-[minmax(0,25rem)_minmax(0,1fr)]",
        )}
      >
        {aside && (
          <div className="space-y-6 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto">
            <BenchPlayer
              recording={recording}
              working={working}
              control={player}
              version={stamp.words}
              onLine={setSpoken}
            />
            {stages}
          </div>
        )}

        <div className={cx("min-w-0", !aside && "max-w-[46rem]")}>
          {open && (
            <>
              {!film && stages && <div className="pb-8">{stages}</div>}
              <WordsEditor
                key={`words-${stamp.words}`}
                recording={recording}
                readOnly={fixed}
                seek={seek}
                spoken={spoken}
                onSaved={(next) => {
                  setRecording(next);
                  setStamp((now) => ({ ...now, words: now.words + 1 }));
                  handOver("words-save");
                  setFailure("");
                  toast(t("record.bench.words.saved"));
                }}
                onConflict={() => void conflict()}
                onDirty={wordsDirty}
              />
              <StepsEditor
                key={`steps-${stamp.steps}`}
                recording={recording}
                terms={terms}
                readOnly={fixed}
                seek={seek}
                onSaved={(next) => {
                  setRecording(next);
                  setStamp((now) => ({ ...now, steps: now.steps + 1 }));
                  handOver("steps-save");
                  setFailure("");
                  toast(t("record.bench.steps.saved"));
                }}
                onConflict={() => void conflict()}
                onDirty={stepsDirty}
                onFind={
                  mayPrepare && job && recording.transcript
                    ? () => void ask("process", { from_stage: "find_steps" })
                    : undefined
                }
              />
              {recording.course && (
                <>
                  <QuestionList
                    recording={recording}
                    readOnly={fixed}
                    onChanged={setRecording}
                    onConflict={() => void conflict()}
                  />
                  {(standing === "draft" || standing === "back" || standing === "sent" || working) && (
                    <SendPanel
                      recording={recording}
                      canSend={!working && (standing === "draft" || standing === "back")}
                      onAllow={rights?.is_yours ? () => setAllowing("publication") : undefined}
                      onSent={(next) => {
                        refresh(next);
                        setFailure("");
                        toast(t("record.bench.send.sent"));
                      }}
                      onConflict={() => void conflict()}
                    />
                  )}
                </>
              )}
            </>
          )}

          <RightsPanel
            recording={recording}
            withdrawn={withdrawn}
            asking={allowing}
            onAsk={setAllowing}
            onAllowed={(next, what) => {
              // the corrections in progress stay as they are: only what was allowed changed
              setRecording(next);
              setAllowing(null);
              setFailure("");
              toast(t(`record.bench.rights.done.${what}`));
            }}
            onConflict={() => void conflict()}
          />

          <TakeBack recording={recording} withdrawn={withdrawn} onWithdrawn={refresh} />
        </div>
      </div>
    </>
  );
}

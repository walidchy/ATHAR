"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Trash2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/Button";
import { Field, Problem, Tick, useTrouble } from "@/components/form";
import { Moment } from "@/components/record/Moment";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import { emptyLines, isUnsure, linesBody, type Recording, type Segment } from "@/lib/contribute";
import { clock, cx } from "@/lib/format";

/** a line keeps its name, its place in the saved words, while others are removed around it */
type Line = Segment & { key: number };

/** how many rows a line takes where the browser cannot size the box to its words */
const rowsFor = (text: string) => Math.min(8, Math.max(1, Math.ceil(text.length / 64)));

/**
 * What is said in the recording, line by line. A machine may have written the draft: its author
 * corrects it, says that they read it, and only then can a lesson be sent.
 */
export function WordsEditor({
  recording,
  readOnly,
  seek,
  spoken,
  onSaved,
  onConflict,
  onDirty,
}: {
  recording: Recording;
  /** with a reviewer, published, or being prepared right now */
  readOnly: boolean;
  /** sends the film to a moment; absent when there is nothing to play */
  seek?: (seconds: number) => void;
  /** the line of the saved words being said, -1 when there is none */
  spoken: number;
  onSaved: (next: Recording) => void;
  onConflict: () => void;
  onDirty: (dirty: boolean) => void;
}) {
  const { t } = useT();
  const trouble = useTrouble();
  const transcript = recording.transcript;
  const voice = transcript?.language ?? recording.language;
  // a written account has no clock: its lines are numbered, not timed
  const timed = recording.kind !== "transcript";
  const [lines, setLines] = useState<Line[]>(() => (transcript?.segments ?? []).map((line, key) => ({ ...line, key })));
  const [verified, setVerified] = useState(transcript?.is_verified ?? false);
  const [typed, setTyped] = useState("");
  /** a try to save was stopped by the lines themselves */
  const [tried, setTried] = useState(false);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  const before = useMemo(
    () => JSON.stringify(linesBody(transcript?.segments ?? [], transcript?.is_verified ?? false)),
    [transcript],
  );
  const dirty = !readOnly && (transcript ? JSON.stringify(linesBody(lines, verified)) !== before : typed.trim() !== "");
  useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);

  // removing a line takes away the button that had the focus: the keyboard goes to the line that took its place
  const next = useRef<number | null>(null);
  useEffect(() => {
    if (next.current === null) return;
    document.getElementById(`line-${next.current}`)?.focus();
    next.current = null;
  }, [lines.length]);

  // what stopped the last try, for as long as it is still true: a sentence leaves with its cause
  const blank = emptyLines(lines);
  const stuck = !tried
    ? ""
    : blank.length
      ? t("record.bench.words.empty")
      : lines.length === 0
        ? t("record.bench.words.keepOne")
        : "";

  // the same for the box of typed words: the sentence goes as soon as something is written
  const unwritten = tried && !typed.trim();

  const stopped = (error: unknown) => {
    if (error instanceof ApiError && error.status === 409) onConflict();
    else setProblem(trouble(error));
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setProblem("");
    if (blank.length || lines.length === 0) {
      setTried(true);
      if (blank.length) document.getElementById(`line-${blank[0]}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      onSaved(await api.put<Recording>(`/contributions/${recording.id}/transcript`, linesBody(lines, verified)));
    } catch (error) {
      stopped(error);
      setBusy(false);
    }
  };

  const saveTyped = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setProblem("");
    if (!typed.trim()) {
      setTried(true);
      document.getElementById("typed")?.focus();
      return;
    }
    setBusy(true);
    try {
      onSaved(await api.put<Recording>(`/contributions/${recording.id}/transcript`, { text: typed, verified: false }));
    } catch (error) {
      stopped(error);
      setBusy(false);
    }
  };

  const head = (
    <>
      <h2 id="words-title" className="text-2xl">
        {t("record.bench.words.title")}
      </h2>
      {transcript?.is_verified ? (
        <p className="mt-2 max-w-[62ch] text-muted">{t("record.bench.words.confirmed")}</p>
      ) : (
        transcript &&
        !readOnly && (
          <p className="mt-2 max-w-[62ch] text-muted">
            {t(transcript.origin === "speech" ? "record.bench.words.machine" : "record.bench.words.typed")}
            {transcript.engine === "estimated times" && timed && <> {t("record.bench.words.estimated")}</>}
          </p>
        )
      )}
    </>
  );

  if (!transcript)
    return (
      <section aria-labelledby="words-title" className="border-t border-line py-8">
        {head}
        <p className="mt-2 text-muted">{t("record.bench.words.none")}</p>
        {!readOnly && (
          <form onSubmit={saveTyped} noValidate className="mt-5 space-y-4">
            <Field
              id="typed"
              label={t("record.bench.words.type")}
              help={timed ? t("record.bench.words.typeHelp") : undefined}
              error={unwritten ? t("record.bench.words.needed") : undefined}
            >
              <textarea
                id="typed"
                className="field"
                rows={8}
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                maxLength={60000}
                lang={voice}
                dir="auto"
                aria-invalid={unwritten ? true : undefined}
                aria-describedby={unwritten ? "typed-error" : timed ? "typed-help" : undefined}
              />
            </Field>
            <Problem id="words-problem">{problem}</Problem>
            <Button type="submit" id="words-save" className="btn btn-env" busy={busy}>
              {t("record.bench.words.save")}
            </Button>
          </form>
        )}
      </section>
    );

  if (readOnly)
    return (
      <section aria-labelledby="words-title" className="border-t border-line py-8">
        {head}
        <ol className="mt-5 divide-y divide-line border-y border-line">
          {transcript.segments.map((line, i) => (
            <li key={i} className="grid grid-cols-[3.6rem_minmax(0,1fr)] items-baseline gap-x-3 py-2.5">
              {timed ? (
                <Moment at={line.start} seek={seek} now={i === spoken} className="justify-self-start" />
              ) : (
                <span className="text-sm tabular-nums text-muted">{i + 1}</span>
              )}
              <p lang={voice} dir="auto">
                {line.text}
              </p>
            </li>
          ))}
        </ol>
      </section>
    );

  return (
    <section aria-labelledby="words-title" className="border-t border-line py-8">
      {head}
      <form onSubmit={save} noValidate>
        <ol className="mt-5 divide-y divide-line border-y border-line">
          {lines.map((line, i) => {
            const empty = tried && !line.text.trim();
            const unsure = isUnsure(line);
            const corrected = Boolean(line.heard) && line.heard !== line.text;
            const notes = [unsure && `line-${i}-unsure`, corrected && `line-${i}-heard`].filter(Boolean).join(" ");
            return (
              <li
                key={line.key}
                className={cx(
                  "grid items-start gap-x-3 gap-y-1.5 py-3 sm:grid-cols-[3.6rem_minmax(0,1fr)_auto]",
                  // on a phone the moment sits above its line, which keeps the words wide enough to read
                  timed ? "grid-cols-[minmax(0,1fr)_auto]" : "grid-cols-[1.25rem_minmax(0,1fr)_auto]",
                )}
              >
                {timed ? (
                  <Moment
                    at={line.start}
                    seek={seek}
                    now={line.key === spoken}
                    className="col-span-2 justify-self-start sm:col-span-1 sm:mt-2"
                  />
                ) : (
                  <span className="mt-3 text-sm tabular-nums text-muted">{i + 1}</span>
                )}
                <div className="min-w-0">
                  <label htmlFor={`line-${i}`} className="sr-only">
                    {timed
                      ? t("record.bench.words.line", { n: i + 1, time: clock(line.start) })
                      : t("record.bench.words.lineOnly", { n: i + 1 })}
                  </label>
                  <textarea
                    id={`line-${i}`}
                    className="field field-line"
                    rows={rowsFor(line.text)}
                    value={line.text}
                    onChange={(event) =>
                      setLines((all) => all.map((one, at) => (at === i ? { ...one, text: event.target.value } : one)))
                    }
                    maxLength={2000}
                    lang={voice}
                    dir="auto"
                    aria-invalid={empty ? true : undefined}
                    aria-describedby={notes || undefined}
                  />
                  {unsure && (
                    <p id={`line-${i}-unsure`} className="mt-1.5 flex items-start gap-1.5 text-sm text-warn">
                      <TriangleAlert size={14} aria-hidden="true" className="mt-1 shrink-0" />
                      {t("record.bench.words.unsure")}
                    </p>
                  )}
                  {corrected && (
                    <p id={`line-${i}-heard`} className="mt-1.5 text-sm text-muted">
                      {t("record.bench.words.heard")}{" "}
                      <bdi lang={voice} dir="auto">
                        {line.heard}
                      </bdi>
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm mt-1 px-2.5"
                  aria-label={t("record.bench.words.remove", { n: i + 1 })}
                  onClick={() => {
                    next.current = Math.min(i, lines.length - 2);
                    setLines((all) => all.filter((_, at) => at !== i));
                  }}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ol>
        <div className="mt-5 max-w-[44rem]">
          <Tick
            id="words-checked"
            checked={verified}
            onChange={setVerified}
            label={t("record.bench.words.checked")}
            help={t("record.bench.words.checkedHelp")}
          />
        </div>
        <div className="mt-4">
          <Problem id="words-problem">{stuck || problem}</Problem>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button type="submit" id="words-save" className="btn btn-env" busy={busy}>
            {t("record.bench.words.save")}
          </Button>
          {dirty && <span className="chip">{t("record.bench.unsaved")}</span>}
        </div>
      </form>
    </section>
  );
}

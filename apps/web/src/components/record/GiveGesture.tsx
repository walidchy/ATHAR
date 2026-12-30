"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/Button";
import { Choice, Field, focusSoon, Outcome, Problem, Tick, useTrouble } from "@/components/form";
import { GivenList } from "@/components/record/GivenList";
import { Sign } from "@/components/Sign";
import { GestureStage } from "@/components/studio/GestureStage";
import { envVars } from "@/components/ui";
import { useT } from "@/i18n/client";
import { api, useApi } from "@/lib/api";
import { apart } from "@/lib/format";
import type { Asked, Point } from "@/lib/gesture";
import {
  COUNTS,
  MAKER_MAX,
  NOTE_MAX,
  TIMES,
  TITLE,
  WAY,
  type Counts,
  type Found,
  type GiveForm,
  type GivenGesture,
} from "@/lib/give";
import { READER_MB } from "@/lib/hands/reader";
import { PAINT } from "@/lib/paint";

/**
 * A practitioner shows a gesture of their own to the camera, is told what was read in it, names it and sends it to a
 * reviewer. What leaves the page is the path of the hand: the server reads it again, and nothing is shown to a learner
 * before a reviewer has let it in.
 */
export function GiveGesture({ form, name, initial }: { form: GiveForm; name: string; initial: GivenGesture[] }) {
  const { t, locale } = useT();
  const trouble = useTrouble();
  const { data, reload } = useApi<GivenGesture[]>("/gestures", initial);
  const mine = data ?? initial;
  const choices = TIMES.filter((n) => n >= form.fewest && n <= form.most);

  const [bench, setBench] = useState(form.workshops[0].slug);
  const [counts, setCounts] = useState<Counts>("blow");
  const [times, setTimes] = useState<number>(choices.includes(12) ? 12 : choices[0]);
  const [trace, setTrace] = useState<Point[]>();
  const [found, setFound] = useState<Found | null>(null);
  const [reading, setReading] = useState(false);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [maker, setMaker] = useState(name);
  const [own, setOwn] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [received, setReceived] = useState<string | null>(null);
  /** the gesture the server was last asked to read: an answer about an earlier one is dropped */
  const asked = useRef(0);

  const env = form.workshops.find((shop) => shop.slug === bench)?.environment;
  const wanted = useMemo<Asked>(() => ({ way: WAY[counts], counts, count: times }), [counts, times]);
  const forget = () => {
    asked.current += 1;
    setTrace(undefined);
    setFound(null);
    setReading(false);
    setFailure("");
  };

  const read = async (next: Point[]) => {
    const ticket = ++asked.current;
    setTrace(next);
    setFound(null);
    setFailure("");
    setReading(true);
    try {
      const answer = await api.post<Found>("/gestures/read", { counts, trace: next });
      if (ticket === asked.current) setFound(answer);
    } catch (error) {
      if (ticket === asked.current) setFailure(trouble(error, { 422: t("record.give.error.refused") }));
    } finally {
      if (ticket === asked.current) setReading(false);
    }
  };

  const missing = { title: title.trim().length < TITLE.min, own: !own, agreed: !agreed };
  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !trace) return;
    setTried(true);
    setFailure("");
    const first = missing.title ? "give-title" : missing.own ? "give-own" : missing.agreed ? "give-agreed" : null;
    if (first) return void document.getElementById(first)?.focus();
    setBusy(true);
    try {
      const row = await api.post<GivenGesture>("/gestures", {
        workshop: bench,
        counts,
        trace,
        title: title.trim(),
        note: note.trim(),
        maker: maker.trim(),
        language: locale,
        own,
        agreed,
      });
      setReceived(row.title);
      forget();
      setTitle("");
      setNote("");
      setOwn(false);
      setAgreed(false);
      setTried(false);
      void reload();
    } catch (error) {
      setFailure(trouble(error, { 409: t("record.give.error.full"), 422: t("record.give.error.refused") }));
    } finally {
      setBusy(false);
    }
  };

  const ready = Boolean(trace && found && !found.problem);
  return (
    <div className="mt-8">
      {received !== null ? (
        <Outcome className="panel max-w-[46rem] p-6">
          <h2 className="text-2xl">{t("record.give.done", { title: apart(received) })}</h2>
          <p className="mt-2 text-muted">{t("record.give.doneBody")}</p>
          <button
            type="button"
            className="btn btn-env mt-5"
            onClick={() => {
              setReceived(null);
              focusSoon("give-where");
            }}
          >
            {t("record.give.another")}
          </button>
        </Outcome>
      ) : (
        <form onSubmit={send} noValidate>
          <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,0.7fr)]">
            <fieldset>
              <legend id="give-where" tabIndex={-1} className="label outline-none">
                {t("record.give.where")}
              </legend>
              <div className="grid gap-2">
                {form.workshops.map((shop) => (
                  <Choice
                    key={shop.slug}
                    id={`give-bench-${shop.slug}`}
                    name="bench"
                    checked={bench === shop.slug}
                    onChange={() => setBench(shop.slug)}
                  >
                    {shop.title}
                  </Choice>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="label">{t("record.give.what")}</legend>
              <div className="grid gap-2">
                {COUNTS.map((kind) => (
                  <Choice
                    key={kind}
                    id={`give-counts-${kind}`}
                    name="counts"
                    checked={counts === kind}
                    onChange={() => {
                      setCounts(kind);
                      forget();
                    }}
                  >
                    <span className="block">{t(`studio.given.counts.${kind}`)}</span>
                    <span className="block text-sm font-normal text-muted">{t(`record.give.countsHelp.${kind}`)}</span>
                  </Choice>
                ))}
              </div>
            </fieldset>
            <Field id="give-times" label={t("record.give.times")}>
              <select
                id="give-times"
                className="field"
                value={times}
                onChange={(event) => {
                  setTimes(Number(event.target.value));
                  forget();
                }}
              >
                {choices.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <section aria-labelledby="give-show" className="mt-10">
            <h2 id="give-show" className="text-2xl">
              {t("record.give.show")}
            </h2>
            <p className="mt-2 max-w-[62ch] text-muted">{t("record.give.showHelp", { n: times })}</p>
            {/* on a wide screen the stage fills a box of a set height: the whole of it stays in sight */}
            <div
              className="env relative mt-5 border border-line lg:h-[min(46rem,calc(100dvh-6rem))] lg:min-h-[36rem]"
              style={env ? envVars(env) : undefined}
            >
              <GestureStage
                asked={wanted}
                glaze={{ one: env?.accent ?? PAINT.terra, two: env?.accent2 ?? PAINT.gold }}
                done={trace}
                busy={reading}
                promise={t("record.give.promise", { n: READER_MB })}
                handOnly
                // A gesture that lacked something is made again: what was said of it goes as the next one begins.
                // One that can be sent stays, until another has been read in its place.
                onBegin={() => !ready && forget()}
                onDone={(next) => void read(next)}
              />
            </div>
            <div className="mt-5 max-w-[62ch]" aria-live="polite">
              <h3 className="text-sm font-semibold">{t("record.give.read")}</h3>
              {reading ? (
                <p className="mt-1 text-muted">{t("record.give.reading")}</p>
              ) : found?.problem ? (
                <div className="notice notice-warn mt-2 text-sm">
                  <span className="notice-sign">
                    <Sign tone="warn" size={17} />
                  </span>
                  <p>{t(`record.give.lack.${found.problem}`)}</p>
                </div>
              ) : found ? (
                <p className="mt-1">
                  <span className="font-semibold">{t("record.give.readN", { n: found.count })}</span>{" "}
                  {t("record.give.asks")}
                </p>
              ) : (
                <p className="mt-1 text-muted">{t("record.give.waiting")}</p>
              )}
            </div>
          </section>

          {ready && (
            <section aria-labelledby="give-about" className="mt-10 max-w-[40rem] space-y-5">
              <h2 id="give-about" className="text-2xl">
                {t("record.give.about")}
              </h2>
              <Field
                id="give-title"
                label={t("record.give.title")}
                help={t("record.give.titleHelp")}
                error={tried && missing.title ? t("record.give.error.title") : undefined}
              >
                <input
                  id="give-title"
                  className="field"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={TITLE.max}
                  autoComplete="off"
                  dir="auto"
                  required
                  aria-invalid={tried && missing.title ? true : undefined}
                  aria-describedby={tried && missing.title ? "give-title-error" : "give-title-help"}
                />
              </Field>
              <Field id="give-note" label={t("record.give.note")} help={t("record.give.noteHelp")}>
                <textarea
                  id="give-note"
                  className="field"
                  rows={3}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  maxLength={NOTE_MAX}
                  dir="auto"
                  aria-describedby="give-note-help"
                />
              </Field>
              <Field id="give-maker" label={t("record.give.maker")} help={t("record.give.makerHelp")}>
                <input
                  id="give-maker"
                  className="field"
                  value={maker}
                  onChange={(event) => setMaker(event.target.value)}
                  maxLength={MAKER_MAX}
                  autoComplete="name"
                  dir="auto"
                  aria-describedby="give-maker-help"
                />
              </Field>
              <div className="space-y-2">
                <Tick
                  id="give-own"
                  checked={own}
                  onChange={setOwn}
                  label={t("record.give.own")}
                  help={tried && missing.own ? t("record.give.error.own") : undefined}
                  invalid={tried && missing.own}
                />
                <Tick
                  id="give-agreed"
                  checked={agreed}
                  onChange={setAgreed}
                  label={t("record.give.agreed")}
                  help={tried && missing.agreed ? t("record.give.error.agreed") : t("record.give.agreedHelp")}
                  invalid={tried && missing.agreed}
                />
              </div>
              <Button type="submit" className="btn btn-env" busy={busy}>
                {t("record.give.send")}
              </Button>
            </section>
          )}
          <div className="mt-5 max-w-[40rem]">
            <Problem id="give-problem">{failure}</Problem>
          </div>
        </form>
      )}

      {mine.length > 0 && (
        <section aria-labelledby="give-mine" className="mt-14 border-t border-line pt-10">
          <h2 id="give-mine" tabIndex={-1} className="text-2xl outline-none">
            {t("record.give.mine")}
          </h2>
          <GivenList gestures={mine} onChanged={() => void reload()} />
        </section>
      )}
    </div>
  );
}

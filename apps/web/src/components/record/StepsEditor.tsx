"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/Button";
import { Field, Problem, useTrouble } from "@/components/form";
import { Moment } from "@/components/record/Moment";
import { Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import {
  checkSteps,
  newStep,
  said,
  STEP,
  stepDraft,
  stepsBehindWords,
  stepsBody,
  swapSteps,
  type FormInfo,
  type Recording,
  type StepDraft,
  type StepProblem,
} from "@/lib/contribute";
import { clock, cx } from "@/lib/format";

type Term = FormInfo["terms"][number];

/** puts the keyboard on a control once the list has been drawn again */
const focusSoon = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus());

/** The tools or the materials of one step, from the words the lexicon knows. */
function Terms({
  id,
  kind,
  terms,
  chosen,
  onChange,
}: {
  id: string;
  kind: "tool" | "material";
  terms: Term[];
  /** `null`: nobody chose them, the server reads them from the words of the step */
  chosen: string[] | null;
  onChange: (next: string[]) => void;
}) {
  const { t, locale } = useT();
  const tools = kind === "tool";
  const add = t(tools ? "record.bench.steps.addTool" : "record.bench.steps.addMaterial");
  const name = (term: string) => said(terms.find((one) => one.id === term)?.names, locale) || term;
  const left = terms
    .filter((term) => term.kind === kind && !chosen?.includes(term.id))
    .sort((a, b) => said(a.names, locale).localeCompare(said(b.names, locale), locale));
  return (
    <div>
      <p id={`${id}-label`} className="label">
        {t(tools ? "record.bench.steps.tools" : "record.bench.steps.materials")}
      </p>
      {chosen === null ? (
        <p className="text-sm text-muted">{t("record.bench.steps.fromWords")}</p>
      ) : chosen.length === 0 ? (
        <p className="text-sm text-muted">
          {t(tools ? "record.bench.steps.noTools" : "record.bench.steps.noMaterials")}
        </p>
      ) : (
        <ul aria-labelledby={`${id}-label`} className="flex flex-wrap gap-2">
          {chosen.map((term) => (
            <li key={term}>
              <button
                type="button"
                className="chip"
                aria-label={t("record.bench.steps.removeTerm", { name: name(term) })}
                onClick={() => {
                  onChange(chosen.filter((one) => one !== term));
                  focusSoon(id);
                }}
              >
                {name(term)}
                <X size={12} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {(chosen?.length ?? 0) < STEP.terms && left.length > 0 && (
        <select
          id={id}
          className="field field-sm mt-2"
          value=""
          aria-label={add}
          onChange={(event) => event.target.value && onChange([...(chosen ?? []), event.target.value])}
        >
          <option value="">{add}</option>
          {left.map((term) => (
            <option key={term.id} value={term.id}>
              {said(term.names, locale)}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

/** The picture the server took of the recording where a step starts. */
function Still({ src, at, label, seek }: { src: string; at: number; label: string; seek?: (seconds: number) => void }) {
  // eslint-disable-next-line @next/next/no-img-element
  const picture = <img src={src} alt={seek ? "" : label} className="aspect-video w-full object-cover" loading="lazy" />;
  if (!seek) return picture;
  return (
    <button type="button" className="block w-full" aria-label={label} onClick={() => seek(at)}>
      {picture}
    </button>
  );
}

/**
 * The gesture cut into steps. The machine drafts them from the words; the person who knows the
 * gesture names each one, sets where it starts, and writes the cautions, which nobody else may add.
 */
export function StepsEditor({
  recording,
  terms,
  readOnly,
  seek,
  onSaved,
  onConflict,
  onDirty,
  onFind,
}: {
  recording: Recording;
  terms: Term[];
  /** with a reviewer, published, or being prepared right now */
  readOnly: boolean;
  /** sends the film to a moment; absent when there is nothing to play */
  seek?: (seconds: number) => void;
  onSaved: (next: Recording) => void;
  onConflict: () => void;
  onDirty: (dirty: boolean) => void;
  /** asks the server to cut the steps again from the saved words; absent when it may not */
  onFind?: () => void;
}) {
  const { t, locale } = useT();
  const trouble = useTrouble();
  const voice = recording.transcript?.language ?? recording.language;
  // a film fixes the order of its steps by their start; a written account has none, so its steps are moved by hand
  const timed = recording.kind !== "transcript";
  const [drafts, setDrafts] = useState<StepDraft[]>(() => recording.steps.map(stepDraft));
  const [problems, setProblems] = useState<StepProblem[]>([]);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const made = useRef(0);

  const before = useMemo(() => JSON.stringify(stepsBody(recording.steps.map(stepDraft))), [recording.steps]);
  const dirty = !readOnly && JSON.stringify(stepsBody(drafts)) !== before;
  useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);

  // the question replaces the button that was pressed, and the button comes back when it is answered
  const asked = useRef(false);
  useEffect(() => {
    if (asking) focusSoon("steps-keep");
    else if (asked.current) focusSoon("steps-again");
    asked.current = asking;
  }, [asking]);

  // what the last try to save found, less what has been put right since: a sentence leaves with its cause
  const open = checkSteps(drafts);
  const stopped = problems.filter((one) => open.some((now) => now.index === one.index && now.field === one.field));
  const wrong = (index: number, field: StepProblem["field"]) =>
    stopped.some((one) => one.index === index && one.field === field);

  const set = (index: number, changes: Partial<StepDraft>) =>
    setDrafts((all) => all.map((one, at) => (at === index ? { ...one, ...changes } : one)));
  /** the list changed shape, so what was found no longer points at the right steps */
  const reshape = (next: StepDraft[]) => {
    setProblems([]);
    setFailure("");
    setDrafts(next);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (drafts.length === 0) {
      setFailure(t("record.bench.steps.keepOne"));
      return;
    }
    const found = checkSteps(drafts);
    setProblems(found);
    setFailure("");
    if (found.length) {
      const { index, field } = found[0];
      document.getElementById(`step-${index}-${field === "order" ? "to" : field}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      onSaved(await api.put<Recording>(`/contributions/${recording.id}/steps`, stepsBody(drafts)));
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) onConflict();
      else if (error instanceof ApiError && error.status === 422 && typeof error.detail === "string")
        setFailure(t("record.bench.steps.unknown"));
      else setFailure(trouble(error));
      setBusy(false);
    }
  };

  const head = (
    <>
      <h2 id="steps-title" className="text-2xl">
        {t("record.bench.steps.title")}
      </h2>
      <p className="mt-2 max-w-[62ch] text-muted">{t("record.bench.steps.lead")}</p>
    </>
  );
  const named = (ids: string[]) =>
    ids.map((id) => said(terms.find((one) => one.id === id)?.names, locale) || id).join(", ");

  if (readOnly)
    return (
      <section aria-labelledby="steps-title" className="border-t border-line py-8">
        {head}
        {recording.steps.length === 0 ? (
          <p className="mt-4 text-muted">{t("record.bench.steps.none")}</p>
        ) : (
          <ol className="mt-5 space-y-4">
            {recording.steps.map((step, i) => (
              <li key={step.id} className="panel p-5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <h3 className="min-w-0 text-lg">
                    <span className="tabular-nums text-muted">{i + 1}. </span>
                    <span lang={voice} dir="auto">
                      {step.title}
                    </span>
                  </h3>
                  {timed && <Moment at={step.start_seconds} seek={seek} />}
                </div>
                <div
                  className={cx(
                    "mt-3 grid grid-cols-[minmax(0,1fr)] gap-4",
                    step.keyframe && "sm:grid-cols-[10rem_minmax(0,1fr)]",
                  )}
                >
                  {step.keyframe && (
                    <Still
                      src={step.keyframe}
                      at={step.start_seconds}
                      label={t("record.bench.steps.picture", { time: clock(step.start_seconds) })}
                      seek={seek}
                    />
                  )}
                  <div className="min-w-0 space-y-2">
                    {step.detail && (
                      <p lang={voice} dir="auto">
                        {step.detail}
                      </p>
                    )}
                    {(step.tools.length > 0 || step.materials.length > 0) && (
                      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
                        {step.tools.length > 0 && (
                          <>
                            <dt className="font-semibold">{t("record.bench.steps.tools")}</dt>
                            <dd>{named(step.tools)}</dd>
                          </>
                        )}
                        {step.materials.length > 0 && (
                          <>
                            <dt className="font-semibold">{t("record.bench.steps.materials")}</dt>
                            <dd>{named(step.materials)}</dd>
                          </>
                        )}
                      </dl>
                    )}
                    {step.cautions.length > 0 && (
                      <div className="text-sm">
                        <p className="font-semibold">{t("record.bench.steps.cautions")}</p>
                        <ul className="mt-1 list-disc ps-5" lang={voice} dir="auto">
                          {step.cautions.map((caution, at) => (
                            <li key={at}>{caution}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    );

  return (
    <section aria-labelledby="steps-title" className="border-t border-line py-8">
      {head}
      <p className="mt-2 max-w-[62ch] text-sm text-muted">{t("record.bench.steps.cautionsHelp")}</p>
      {onFind && stepsBehindWords(recording) && (
        <div className="mt-4 max-w-[46rem]">
          <Notice
            title={t("record.bench.steps.behind")}
            action={
              <button type="button" className="btn btn-env btn-sm" onClick={() => (dirty ? setAsking(true) : onFind())}>
                {t("record.bench.steps.again")}
              </button>
            }
          />
        </div>
      )}
      <form onSubmit={save} noValidate>
        {drafts.length === 0 ? (
          <p className="mt-4 text-muted">{t("record.bench.steps.none")}</p>
        ) : (
          <ol className="mt-5 space-y-4">
            {drafts.map((draft, i) => {
              const label = t("record.bench.steps.step", { n: i + 1 });
              const badTitle = wrong(i, "title");
              const badFrom = wrong(i, "from");
              const badTo = wrong(i, "to") || wrong(i, "order");
              return (
                <li key={draft.key} className="panel p-5">
                  <div role="group" aria-labelledby={`step-${i}-name`}>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <h3 id={`step-${i}-name`} className="text-lg">
                        {label}
                      </h3>
                      {draft.origin !== "new" && (
                        <span className="chip">
                          {t(draft.origin === "human" ? "record.bench.steps.yours" : "record.bench.steps.drafted")}
                        </span>
                      )}
                      {timed && seek && draft.origin !== "new" && <Moment at={draft.start_seconds} seek={seek} />}
                      <span className="ms-auto flex gap-2">
                        {!timed && (
                          <>
                            <button
                              type="button"
                              id={`step-${draft.key}-up`}
                              className="btn btn-ghost btn-sm px-2.5"
                              disabled={i === 0}
                              aria-label={t("record.bench.steps.up", { n: i + 1 })}
                              onClick={() => {
                                reshape(swapSteps(drafts, i - 1, i));
                                focusSoon(`step-${draft.key}-${i === 1 ? "down" : "up"}`);
                              }}
                            >
                              <ArrowUp size={15} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              id={`step-${draft.key}-down`}
                              className="btn btn-ghost btn-sm px-2.5"
                              disabled={i === drafts.length - 1}
                              aria-label={t("record.bench.steps.down", { n: i + 1 })}
                              onClick={() => {
                                reshape(swapSteps(drafts, i, i + 1));
                                focusSoon(`step-${draft.key}-${i === drafts.length - 2 ? "up" : "down"}`);
                              }}
                            >
                              <ArrowDown size={15} aria-hidden="true" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm px-2.5"
                          aria-label={t("record.bench.steps.remove", { n: i + 1 })}
                          onClick={() => {
                            reshape(drafts.filter((_, at) => at !== i));
                            focusSoon(drafts.length > 1 ? `step-${Math.min(i, drafts.length - 2)}-title` : "steps-add");
                          }}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </span>
                    </div>

                    <div
                      className={cx(
                        "mt-4 grid grid-cols-[minmax(0,1fr)] gap-5",
                        draft.keyframe && "sm:grid-cols-[10rem_minmax(0,1fr)]",
                      )}
                    >
                      {draft.keyframe && (
                        <div>
                          <Still
                            src={draft.keyframe}
                            at={draft.start_seconds}
                            label={t("record.bench.steps.picture", { time: clock(draft.start_seconds) })}
                            seek={seek}
                          />
                        </div>
                      )}
                      <div className="min-w-0 space-y-4">
                        <Field
                          id={`step-${i}-title`}
                          label={t("record.bench.steps.name")}
                          error={badTitle ? t("record.bench.steps.title2") : undefined}
                        >
                          <input
                            id={`step-${i}-title`}
                            className="field"
                            value={draft.title}
                            onChange={(event) => set(i, { title: event.target.value })}
                            maxLength={STEP.titleMax}
                            lang={voice}
                            dir="auto"
                            autoComplete="off"
                            aria-invalid={badTitle ? true : undefined}
                            aria-describedby={badTitle ? `step-${i}-title-error` : undefined}
                          />
                        </Field>
                        <Field id={`step-${i}-detail`} label={t("record.bench.steps.detail")}>
                          <textarea
                            id={`step-${i}-detail`}
                            className="field"
                            rows={3}
                            value={draft.detail}
                            onChange={(event) => set(i, { detail: event.target.value })}
                            maxLength={STEP.detailMax}
                            lang={voice}
                            dir="auto"
                          />
                        </Field>
                        {timed && (
                          <div className="flex flex-wrap gap-4">
                            <div className="w-28">
                              <Field
                                id={`step-${i}-from`}
                                label={t("record.bench.steps.from")}
                                error={badFrom ? t("record.bench.steps.time") : undefined}
                              >
                                <input
                                  id={`step-${i}-from`}
                                  className="field tabular-nums"
                                  dir="ltr"
                                  inputMode="numeric"
                                  autoComplete="off"
                                  value={draft.from}
                                  onChange={(event) => set(i, { from: event.target.value })}
                                  maxLength={9}
                                  aria-invalid={badFrom ? true : undefined}
                                  aria-describedby={badFrom ? `step-${i}-from-error` : undefined}
                                />
                              </Field>
                            </div>
                            <div className="w-28">
                              <Field
                                id={`step-${i}-to`}
                                label={t("record.bench.steps.to")}
                                error={
                                  wrong(i, "to")
                                    ? t("record.bench.steps.time")
                                    : wrong(i, "order")
                                      ? t("record.bench.steps.order")
                                      : undefined
                                }
                              >
                                <input
                                  id={`step-${i}-to`}
                                  className="field tabular-nums"
                                  dir="ltr"
                                  inputMode="numeric"
                                  autoComplete="off"
                                  value={draft.to}
                                  onChange={(event) => set(i, { to: event.target.value })}
                                  maxLength={9}
                                  aria-invalid={badTo ? true : undefined}
                                  aria-describedby={badTo ? `step-${i}-to-error` : undefined}
                                />
                              </Field>
                            </div>
                          </div>
                        )}
                        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
                          <Terms
                            id={`step-${i}-tools`}
                            kind="tool"
                            terms={terms}
                            chosen={draft.tools}
                            onChange={(tools) => set(i, { tools })}
                          />
                          <Terms
                            id={`step-${i}-materials`}
                            kind="material"
                            terms={terms}
                            chosen={draft.materials}
                            onChange={(materials) => set(i, { materials })}
                          />
                        </div>
                        <div>
                          <p id={`step-${i}-cautions`} className="label">
                            {t("record.bench.steps.cautions")}
                          </p>
                          {draft.cautions.length > 0 && (
                            <ul aria-labelledby={`step-${i}-cautions`} className="mb-2 space-y-2">
                              {draft.cautions.map((caution, at) => (
                                <li key={at} className="flex gap-2">
                                  <input
                                    id={`step-${i}-caution-${at}`}
                                    className="field"
                                    value={caution}
                                    onChange={(event) =>
                                      set(i, {
                                        cautions: draft.cautions.map((one, n) => (n === at ? event.target.value : one)),
                                      })
                                    }
                                    maxLength={STEP.cautionMax}
                                    lang={voice}
                                    dir="auto"
                                    autoComplete="off"
                                    aria-label={t("record.bench.steps.caution", { n: at + 1 })}
                                  />
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-sm px-2.5"
                                    aria-label={t("record.bench.steps.removeCaution", { n: at + 1 })}
                                    onClick={() => {
                                      set(i, { cautions: draft.cautions.filter((_, n) => n !== at) });
                                      focusSoon(`step-${i}-caution-add`);
                                    }}
                                  >
                                    <X size={15} aria-hidden="true" />
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                          {draft.cautions.length < STEP.cautions && (
                            <button
                              type="button"
                              id={`step-${i}-caution-add`}
                              className="btn btn-ghost btn-sm"
                              onClick={() => {
                                set(i, { cautions: [...draft.cautions, ""] });
                                focusSoon(`step-${i}-caution-${draft.cautions.length}`);
                              }}
                            >
                              <Plus size={14} aria-hidden="true" />
                              {t("record.bench.steps.addCaution")}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        <div className="mt-4">
          <button
            type="button"
            id="steps-add"
            className="btn btn-ghost btn-sm"
            disabled={drafts.length >= STEP.most}
            onClick={() => {
              made.current += 1;
              reshape([...drafts, newStep(drafts[drafts.length - 1], `new-${made.current}`)]);
              focusSoon(`step-${drafts.length}-title`);
            }}
          >
            <Plus size={14} aria-hidden="true" />
            {t("record.bench.steps.add")}
          </button>
          {drafts.length >= STEP.most && (
            <p className="mt-2 text-sm text-muted">{t("record.bench.steps.most", { n: STEP.most })}</p>
          )}
        </div>
        <div className="mt-5">
          <Problem id="steps-problem">{stopped.length ? t("record.bench.steps.fix") : failure}</Problem>
        </div>
        {/* with no step on the page and none on the server there is nothing to save yet */}
        {(drafts.length > 0 || recording.steps.length > 0) && (
          <>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button type="submit" className="btn btn-env" busy={busy}>
                {t("record.bench.steps.save")}
              </Button>
              {dirty && <span className="chip">{t("record.bench.unsaved")}</span>}
            </div>
            {timed && <p className="mt-3 text-sm text-muted">{t("record.bench.steps.sorted")}</p>}
          </>
        )}
      </form>

      {onFind && (
        <div className="mt-6 border-t border-line pt-5">
          {asking && drafts.length > 0 ? (
            <div role="group" aria-labelledby="steps-again-what">
              <p id="steps-again-what" className="max-w-[62ch]">
                {t("record.bench.steps.againHelp")}
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                <button type="button" className="btn btn-env btn-sm" onClick={onFind}>
                  {t("record.bench.steps.again")}
                </button>
                <button type="button" id="steps-keep" className="btn btn-ghost btn-sm" onClick={() => setAsking(false)}>
                  {t("record.bench.steps.keep")}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              id="steps-again"
              className="btn btn-ghost btn-sm"
              onClick={() => (drafts.length > 0 ? setAsking(true) : onFind())}
            >
              {t("record.bench.steps.again")}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

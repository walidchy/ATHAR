"use client";

import { useId } from "react";
import { ArrowDown, ArrowUp, Check, X } from "lucide-react";
import { useT } from "@/i18n/client";
import { clock, cx } from "@/lib/format";
import { moved, type Answer, type Marked, type Question } from "@/lib/learn";
import { useTongue } from "./tongue";

/**
 * The place where one question is answered. It only shapes the answer the way the server
 * expects it: whether the answer is right is never decided here.
 */
export function QuestionField({
  question,
  labelledBy,
  answer,
  onChange,
  disabled = false,
}: {
  question: Question;
  /** the element that holds the question's own words */
  labelledBy: string;
  answer: Answer;
  onChange: (answer: Answer) => void;
  disabled?: boolean;
}) {
  const { t } = useT();
  const id = useId();
  const labels = new Map(question.options.map((option) => [option.key, option.label]));

  if (question.type === "number") {
    return (
      <div className="max-w-[15rem]">
        <label className="label" htmlFor={`${id}-n`}>
          {t("learn.quiz.number")}
        </label>
        <div className="flex items-center gap-2" dir="ltr">
          <input
            id={`${id}-n`}
            aria-describedby={labelledBy}
            className="field"
            inputMode="decimal"
            autoComplete="off"
            maxLength={12}
            disabled={disabled}
            value={typeof answer === "string" ? answer : ""}
            onChange={(e) => onChange(e.target.value)}
          />
          {question.unit && <span className="display text-xl">{question.unit}</span>}
        </div>
      </div>
    );
  }

  if (question.type === "single" || question.type === "true_false") {
    return (
      <fieldset disabled={disabled} aria-labelledby={`${labelledBy} ${id}-how`} className="grid gap-2">
        <legend id={`${id}-how`} className="mb-2 text-sm text-muted">
          {t("learn.quiz.single")}
        </legend>
        {question.options.map((option) => (
          <label key={option.key} className="choice">
            <input
              type="radio"
              name={id}
              className="mt-1.5 accent-env"
              checked={answer === option.key}
              onChange={() => onChange(option.key)}
            />
            <bdi>{option.label}</bdi>
          </label>
        ))}
      </fieldset>
    );
  }

  if (question.type === "multiple") {
    const picked = Array.isArray(answer) ? answer : [];
    return (
      <fieldset disabled={disabled} aria-labelledby={`${labelledBy} ${id}-how`} className="grid gap-2">
        <legend id={`${id}-how`} className="mb-2 text-sm text-muted">
          {t("learn.quiz.multiple")}
        </legend>
        {question.options.map((option) => (
          <label key={option.key} className="choice">
            <input
              type="checkbox"
              className="mt-1.5 accent-env"
              checked={picked.includes(option.key)}
              onChange={(e) =>
                onChange(e.target.checked ? [...picked, option.key] : picked.filter((key) => key !== option.key))
              }
            />
            <bdi>{option.label}</bdi>
          </label>
        ))}
      </fieldset>
    );
  }

  if (question.type === "order") {
    const order = Array.isArray(answer) ? answer : question.options.map((option) => option.key);
    return (
      <div role="group" aria-labelledby={`${labelledBy} ${id}-how`}>
        <p id={`${id}-how`} className="mb-2 text-sm text-muted">
          {t("learn.quiz.order")}
        </p>
        <ol className="grid gap-2">
          {order.map((key, i) => {
            const label = labels.get(key) ?? key;
            return (
              <li key={key} className="flex items-center gap-3 border border-line bg-card p-2 ps-3">
                <span className="display w-5 text-center text-lg tabular-nums text-muted" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <bdi>{label}</bdi>
                </span>
                <span className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    className="grid h-9 w-9 place-items-center border border-line hover:border-fg disabled:opacity-35"
                    disabled={disabled || i === 0}
                    aria-label={t("learn.quiz.up", { label })}
                    onClick={() => onChange(moved(order, i, -1))}
                  >
                    <ArrowUp size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="grid h-9 w-9 place-items-center border border-line hover:border-fg disabled:opacity-35"
                    disabled={disabled || i === order.length - 1}
                    aria-label={t("learn.quiz.down", { label })}
                    onClick={() => onChange(moved(order, i, 1))}
                  >
                    <ArrowDown size={16} aria-hidden="true" />
                  </button>
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  // match: every item on the left takes one partner from the right
  const pairs = typeof answer === "object" && !Array.isArray(answer) ? answer : {};
  return (
    <div role="group" aria-labelledby={`${labelledBy} ${id}-how`}>
      <p id={`${id}-how`} className="mb-2 text-sm text-muted">
        {t("learn.quiz.match")}
      </p>
      <ul className="grid gap-2">
        {question.options.map((option) => (
          <li
            key={option.key}
            className="grid items-center gap-x-4 gap-y-1.5 border border-line bg-card p-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
          >
            <label htmlFor={`${id}-${option.key}`} className="font-semibold">
              <bdi>{option.label}</bdi>
            </label>
            <select
              id={`${id}-${option.key}`}
              className="field"
              disabled={disabled}
              value={pairs[option.key] ?? ""}
              onChange={(e) => onChange({ ...pairs, [option.key]: e.target.value })}
            >
              <option value="">{t("learn.quiz.choose")}</option>
              {(question.targets ?? []).map((target) => (
                <option key={target.key} value={target.key}>
                  {target.label}
                </option>
              ))}
            </select>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What the server said about one answer: right or wrong in words and a sign, never by colour alone. */
export function Marking({
  mark,
  ordered = false,
  onSeek,
}: {
  mark: Marked;
  /** the answer is a sequence: its lines are numbered */ ordered?: boolean;
  onSeek?: (seconds: number) => void;
}) {
  const { t } = useT();
  const written = useTongue();
  const List = ordered ? "ol" : "ul";
  return (
    <div>
      <p className="flex items-center gap-2 font-semibold">
        <span
          className="grid h-6 w-6 shrink-0 place-items-center text-white"
          style={{ background: mark.correct ? "var(--ok)" : "var(--warn)" }}
          aria-hidden="true"
        >
          {mark.correct ? <Check size={15} /> : <X size={15} />}
        </span>
        {t(mark.correct ? "learn.quiz.right" : "learn.quiz.wrong")}
      </p>
      {!mark.correct && mark.solution.length > 0 && (
        <div className="mt-2 text-[0.95rem]">
          <span className="text-muted">{t("learn.quiz.solution")}: </span>
          {mark.solution.length === 1 ? (
            <bdi className="font-semibold">{mark.solution[0]}</bdi>
          ) : (
            <List className={cx("mt-1 space-y-0.5 ps-6 font-semibold", ordered ? "list-decimal" : "list-disc")}>
              {mark.solution.map((line) => (
                <li key={line}>
                  <bdi>{line}</bdi>
                </li>
              ))}
            </List>
          )}
        </div>
      )}
      {mark.explanation && (
        <p className="mt-2 text-[0.95rem]" {...written}>
          {mark.explanation}
        </p>
      )}
      {mark.evidence_seconds != null && onSeek && (
        <button type="button" className="link mt-2 text-sm text-envtext" onClick={() => onSeek(mark.evidence_seconds!)}>
          {t("learn.quiz.evidence", { time: clock(mark.evidence_seconds) })}
        </button>
      )}
    </div>
  );
}

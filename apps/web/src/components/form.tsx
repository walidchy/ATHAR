"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/Button";
import { Sign } from "@/components/Sign";
import { useT } from "@/i18n/client";
import { ApiError } from "@/lib/api";
import { cx } from "@/lib/format";

/**
 * What stopped a request, in the visitor's language: the API answers in English only.
 * `on` gives a form's own sentence for a status; the rest is what every form meets the same way.
 */
export function useTrouble() {
  const { t } = useT();
  return useCallback(
    (error: unknown, on: Partial<Record<number, string>> = {}): string => {
      if (!(error instanceof ApiError)) return t("state.offline");
      const own = on[error.status];
      if (own) return own;
      if (error.status === 401) return t("state.signInNeeded");
      if (error.status === 403) return t("state.forbidden");
      if (error.status === 429) return t("state.tooMany");
      if (error.status === 0 || error.status >= 500) return t("state.offline");
      return t("state.failed");
    },
    [t],
  );
}

/** The one place a form says what stopped it. */
export function Problem({ id, children }: { id: string; children: ReactNode }) {
  return (
    // it stands empty until something stops the form: a screen reader only announces what changes in a place it knows
    <div
      id={id}
      role="alert"
      tabIndex={-1}
      className={children ? "notice notice-warn text-ui font-medium outline-none" : "hidden"}
    >
      {children && <Sign tone="warn" className="notice-sign" />}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Field({
  id,
  label,
  help,
  error,
  children,
}: {
  id: string;
  label: string;
  help?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm font-medium text-warn">
          {error}
        </p>
      ) : help ? (
        <p id={`${id}-help`} className="mt-1.5 text-sm text-muted">
          {help}
        </p>
      ) : null}
    </div>
  );
}

/** A box to tick with its sentence, and a line under it that says what ticking means. */
export function Tick({
  id,
  checked,
  onChange,
  label,
  help,
  disabled,
  invalid,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  help?: ReactNode;
  disabled?: boolean;
  invalid?: boolean;
}) {
  return (
    <label
      htmlFor={id}
      className={cx(
        "flex items-start gap-3 border p-3",
        invalid ? "border-warn" : "border-line",
        // a box that cannot be ticked yet still has to be read: its sentence says why
        disabled ? "text-muted" : "cursor-pointer",
      )}
    >
      <input
        id={id}
        type="checkbox"
        className="mt-1 h-4 w-4 shrink-0"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={help ? `${id}-help` : undefined}
        style={{ accentColor: "var(--env-accent)" }}
      />
      <span>
        <span className="block font-semibold">{label}</span>
        {help && (
          <span id={`${id}-help`} className="block text-sm text-muted">
            {help}
          </span>
        )}
      </span>
    </label>
  );
}

/** One answer among a few, each with its own sentence. Wrap the group in a fieldset with a legend. */
export function Choice({
  id,
  name,
  checked,
  onChange,
  children,
}: {
  id: string;
  name: string;
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
}) {
  return (
    <label
      htmlFor={id}
      className={cx("flex cursor-pointer items-center gap-3 border p-3", checked ? "border-env" : "border-line")}
    >
      <input
        id={id}
        name={name}
        type="radio"
        className="h-4 w-4 shrink-0"
        checked={checked}
        onChange={onChange}
        style={{ accentColor: "var(--env-accent)" }}
      />
      <span className="font-medium">{children}</span>
    </label>
  );
}

/** Puts the keyboard on something that is about to be drawn. */
export const focusSoon = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus());

/**
 * A control that was just used can be gone once the page is drawn again: its row left the list,
 * or the action it offered is no longer possible. The keyboard would be dropped on the page as a
 * whole; `heir` takes it instead, as soon as what held it has really left. When the page may have
 * changed already, what held it has to be noted before and passed as `held`.
 */
export function handOver(heir: string, held = document.activeElement, frames = 30) {
  if (!held || held === document.body) return;
  requestAnimationFrame(() => {
    // the page is drawn again when React gets to it, which may take more than one frame
    if (held.isConnected) return frames > 0 && handOver(heir, held, frames - 1);
    if (document.activeElement === document.body) document.getElementById(heir)?.focus();
  });
}

/** What stands where a form was once it is sent. It takes the keyboard, so it is read out and Tab goes on from there. */
export function Outcome({ className, children }: { className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <div ref={box} tabIndex={-1} className={cx("outline-none", className)}>
      {children}
    </div>
  );
}

/**
 * A question asked in place of the button that raised it, before something is undone or sent.
 * `ask` takes the id of that button: when the question closes without an answer the keyboard
 * goes back to it. `close(true)` says the answer took the button away, so nothing is refocused.
 */
export function useAsking<T extends string>() {
  const [asking, setAsking] = useState<{ what: T; from: string } | null>(null);
  const from = useRef<string | null>(null);
  useEffect(() => {
    if (asking) from.current = asking.from;
    else if (from.current) {
      document.getElementById(from.current)?.focus();
      from.current = null;
    }
  }, [asking]);
  const ask = useCallback((what: T, trigger: string) => setAsking({ what, from: trigger }), []);
  const close = useCallback((settled = false) => {
    if (settled) from.current = null;
    setAsking(null);
  }, []);
  return { asking: asking?.what ?? null, ask, close };
}

/**
 * The question itself. The answer that changes nothing gets the keyboard, unless the question
 * holds a field that has to be filled before any answer: `first` is then the id of that field.
 */
export function Confirm({
  id,
  title,
  body,
  yes,
  no,
  busy,
  tone = "warn",
  first,
  onYes,
  onNo,
  children,
}: {
  id: string;
  title: string;
  body?: ReactNode;
  yes: string;
  no: string;
  busy?: boolean;
  first?: string;
  /** warn for what erases or takes offline, calm for what only adds */
  tone?: "warn" | "calm";
  onYes: () => void;
  onNo: () => void;
  children?: ReactNode;
}) {
  const safe = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    (first ? document.getElementById(first) : safe.current)?.focus();
  }, [first]);
  return (
    <div
      role="group"
      aria-labelledby={`${id}-what`}
      className={cx("notice max-w-[44rem] p-5", tone === "warn" && "notice-warn")}
      // Escape answers no, as it does for every question a page asks
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onNo();
      }}
    >
      <Sign tone={tone === "warn" ? "warn" : "info"} className="notice-sign" />
      <div className="min-w-0 flex-1">
        <p id={`${id}-what`} className="font-semibold">
          {title}
        </p>
        {body && <p className="mt-1 text-muted">{body}</p>}
        {children && <div className="mt-4">{children}</div>}
        <div className="mt-4 flex flex-wrap gap-3">
          <Button
            id={`${id}-yes`}
            className={cx("btn btn-sm", tone === "calm" && "btn-env")}
            busy={busy}
            onClick={onYes}
          >
            {yes}
          </Button>
          <button type="button" id={`${id}-no`} ref={safe} className="btn btn-ghost btn-sm" onClick={onNo}>
            {no}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * The same question for a row of a list, where that panel has no room: one line and two answers,
 * in place of the button that raised it.
 */
export function AskInRow({
  question,
  yes,
  busy,
  onYes,
  onNo,
}: {
  question: string;
  yes: string;
  busy: boolean;
  onYes: () => void;
  onNo: () => void;
}) {
  const { t } = useT();
  const id = useId();
  return (
    <div
      role="group"
      aria-labelledby={id}
      className="flex flex-wrap items-center gap-2.5"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onNo();
      }}
    >
      <p id={id} className="text-sm font-medium">
        {question}
      </p>
      <span className="flex gap-2.5">
        <Button className="btn btn-sm btn-warn" busy={busy} onClick={onYes}>
          {yes}
        </Button>
        <button type="button" className="btn btn-ghost btn-sm" autoFocus onClick={onNo}>
          {t("action.cancel")}
        </button>
      </span>
    </div>
  );
}

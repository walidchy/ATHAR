"use client";

import type { ReactNode } from "react";
import { useT } from "@/i18n/client";
import { ApiError } from "@/lib/api";
import { cx } from "@/lib/format";

/**
 * What stopped a request, in the visitor's language: the API answers in English only.
 * `on` gives a form's own sentence for a status; the rest is what every form meets the same way.
 */
export function useTrouble() {
  const { t } = useT();
  return (error: unknown, on: Partial<Record<number, string>> = {}): string => {
    if (!(error instanceof ApiError)) return t("state.offline");
    const own = on[error.status];
    if (own) return own;
    if (error.status === 401) return t("state.signInNeeded");
    if (error.status === 403) return t("state.forbidden");
    if (error.status === 429) return t("state.tooMany");
    if (error.status === 0 || error.status >= 500) return t("state.offline");
    return t("state.failed");
  };
}

/** The one place a form says what stopped it. */
export function Problem({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p
      id={id}
      role="alert"
      className={cx(
        "border-s-4 border-[var(--warn)] bg-[color-mix(in_srgb,var(--warn)_9%,transparent)] px-3 py-2 text-sm font-medium",
        !children && "hidden",
      )}
    >
      {children}
    </p>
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
        <p id={`${id}-error`} className="mt-1.5 text-sm font-medium text-[var(--warn)]">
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
        invalid ? "border-[var(--warn)]" : "border-line",
        disabled ? "opacity-60" : "cursor-pointer",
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
      className={cx(
        "flex cursor-pointer items-center gap-3 border p-3",
        checked ? "border-[var(--env-accent)]" : "border-line",
      )}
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

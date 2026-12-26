"use client";

import { useState } from "react";
import { Check, Eye, EyeOff } from "lucide-react";
import { Field, useTrouble } from "@/components/form";
import { useT } from "@/i18n/client";
import { PASSWORD_MIN } from "@/lib/door";
import { cx } from "@/lib/format";

/** What went wrong at the door, where a refusal means a wrong password, a dead link or a taken address. */
export function useProblem() {
  const { t } = useT();
  const trouble = useTrouble();
  return (error: unknown, on: { 400?: string; 401?: string; 409?: string } = {}): string =>
    trouble(error, {
      400: on[400] ?? t("auth.error.linkDead"),
      401: on[401] ?? t("auth.error.wrong"),
      403: t("state.failed"),
      409: on[409] ?? t("auth.error.taken"),
      422: t("auth.error.invalid"),
    });
}

/** A password that can be read while it is typed. With `fresh`, it counts towards the length the server asks for. */
export function PasswordField({
  id,
  label,
  value,
  onChange,
  fresh = false,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  fresh?: boolean;
  error?: string;
}) {
  const { t } = useT();
  const [shown, setShown] = useState(false);
  const enough = value.length >= PASSWORD_MIN;
  const help = fresh ? (
    <span className="flex flex-wrap items-center gap-x-2">
      {t("auth.field.rule")}
      <span
        className={cx("inline-flex items-center gap-1 tabular-nums", enough && "font-semibold text-[var(--ok)]")}
        aria-live="polite"
      >
        {enough && <Check size={14} aria-hidden="true" />}
        {t("auth.field.count", { n: Math.min(value.length, PASSWORD_MIN) })}
      </span>
    </span>
  ) : undefined;
  return (
    <Field id={id} label={label} help={help} error={error}>
      {/* the passphrase is typed left to right in every language: its button stays on its right, clear of the text */}
      <div className="relative" dir="ltr">
        <input
          id={id}
          name={id}
          type={shown ? "text" : "password"}
          className="field"
          style={{ paddingInlineEnd: "3rem" }}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={fresh ? "new-password" : "current-password"}
          maxLength={128}
          required
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : fresh ? `${id}-help` : undefined}
        />
        <button
          type="button"
          onClick={() => setShown(!shown)}
          aria-pressed={shown}
          aria-label={shown ? t("auth.field.hide") : t("auth.field.show")}
          className="absolute inset-y-0 end-0 grid w-11 place-items-center text-muted hover:text-fg"
        >
          {shown ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      </div>
    </Field>
  );
}

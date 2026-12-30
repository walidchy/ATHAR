"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/Button";
import { Field, focusSoon, Outcome, Problem, useTrouble } from "@/components/form";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import { LIMITS, refusalOf } from "@/lib/beside";
import { useServed } from "@/lib/fresh";

/**
 * A reader tells the reviewers that something is wrong with a place. The practitioner is not told who wrote it, and
 * nothing happens to the place before a reviewer has read the report.
 */
export function ReportPlace({
  id,
  reported: served,
  signIn,
}: {
  id: string;
  reported: boolean;
  /** where a visitor signs in first; nothing for someone who already has */
  signIn: string | null;
}) {
  const { t } = useT();
  const trouble = useTrouble();
  const [reported, setReported] = useServed(served);
  const [fresh, setFresh] = useState(false);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const short = tried && reason.trim().length < LIMITS.reason.min;

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setTried(true);
    setFailure("");
    if (reason.trim().length < LIMITS.reason.min) {
      document.getElementById("report-reason")?.focus();
      return;
    }
    setBusy(true);
    try {
      await api.post(`/apprenticeships/${id}/reports`, { reason: reason.trim() });
      setFresh(true);
      setReported(true);
    } catch (error) {
      // the reviewers already have one from this reader: that is what the page then says
      if (error instanceof ApiError && refusalOf(error.detail)?.problem === "reported") {
        setFresh(true);
        setReported(true);
      } else setFailure(trouble(error));
    } finally {
      setBusy(false);
    }
  };

  if (signIn)
    return (
      <p className="text-sm">
        <Link href={signIn} className="link-text text-muted">
          {t("beside.report.signIn")}
        </Link>
      </p>
    );
  if (reported) {
    const Box = fresh ? Outcome : "div";
    return (
      <Box>
        <p className="text-sm text-muted">{t("beside.report.done")}</p>
      </Box>
    );
  }
  if (!open)
    return (
      <button
        type="button"
        id="report-open"
        className="link link-quiet text-sm text-muted"
        onClick={() => {
          setOpen(true);
          focusSoon("report-reason");
        }}
      >
        {t("beside.report.open")}
      </button>
    );
  return (
    <form onSubmit={send} noValidate className="max-w-[40rem] space-y-4">
      <Field
        id="report-reason"
        label={t("beside.report.reason")}
        help={t("beside.report.reasonHelp", { n: LIMITS.reason.min })}
        error={short ? t("beside.report.short", { n: LIMITS.reason.min }) : undefined}
      >
        <textarea
          id="report-reason"
          className="field"
          rows={4}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={LIMITS.reason.max}
          dir="auto"
          required
          aria-invalid={short ? true : undefined}
          aria-describedby={`report-reason-${short ? "error" : "help"}`}
        />
      </Field>
      <Problem id="report-problem">{failure}</Problem>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" className="btn btn-sm" busy={busy}>
          {t("beside.report.send")}
        </Button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            setOpen(false);
            focusSoon("report-open");
          }}
        >
          {t("beside.report.cancel")}
        </button>
      </div>
    </form>
  );
}

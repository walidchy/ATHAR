"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/Button";
import { Field, Problem, useTrouble } from "@/components/form";
import { LOCALES } from "@/i18n";
import { useT } from "@/i18n/client";
import { capital } from "@/lib/format";
import {
  checkReference,
  emptyReference,
  referenceBody,
  REFERENCE_RIGHTS,
  type CraftName,
  type ReferenceDraft,
  type ReferenceProblem,
} from "@/lib/admin";
import { api, ApiError } from "@/lib/api";

/** The reasons the server gives for refusing a link, each with a sentence of its own. */
const REFUSALS = ["address", "shown_only", "not_embeddable", "not_found", "already_there"] as const;

/** The fields in the order they stand, so the first one that is wrong takes the keyboard. */
const ORDER: readonly ReferenceProblem[] = ["craft_slug", "title", "creator", "url", "rights_status"];

/**
 * Registers a page of the web or a video to show beside a craft. It is linked or embedded and
 * never copied: the statuses that allow processing are not offered here.
 */
export function AddReference({
  crafts,
  onAdded,
  onCancel,
}: {
  crafts: CraftName[];
  onAdded: (title: string, craft: string) => Promise<void>;
  onCancel: () => void;
}) {
  const { t } = useT();
  const trouble = useTrouble();
  const [draft, setDraft] = useState<ReferenceDraft>(emptyReference);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const wrong = tried ? checkReference(draft) : [];
  const set = <K extends keyof ReferenceDraft>(key: K, value: ReferenceDraft[K]) =>
    setDraft((now) => ({ ...now, [key]: value }));
  const error = (field: ReferenceProblem) =>
    wrong.includes(field) ? t(`admin.sources.add.problem.${field}`) : undefined;

  useEffect(() => {
    document.getElementById("ref-craft_slug")?.focus();
  }, []);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setTried(true);
    setFailure("");
    const problems = checkReference(draft);
    if (problems.length) {
      document.getElementById(`ref-${ORDER.find((field) => problems.includes(field))}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      const body = referenceBody(draft);
      const made = await api.post<{ title: string }>("/admin/sources", body);
      await onAdded(made.title, body.craft_slug);
    } catch (caught) {
      const code = caught instanceof ApiError ? (caught.detail as { code?: string } | null)?.code : undefined;
      const refused = REFUSALS.find((reason) => reason === code);
      setFailure(
        refused
          ? t(`admin.sources.add.refused.${refused}`)
          : trouble(caught, { 404: t("admin.sources.add.refused.craft"), 422: t("admin.sources.add.problem.url") }),
      );
    } finally {
      setBusy(false);
    }
  };

  const describedBy = (field: ReferenceProblem, help = false) =>
    wrong.includes(field) ? `ref-${field}-error` : help ? `ref-${field}-help` : undefined;

  return (
    <form onSubmit={send} noValidate aria-labelledby="ref-title-of-form" className="panel max-w-[46rem] p-5 sm:p-6">
      <h2 id="ref-title-of-form" className="text-xl">
        {t("admin.sources.add.title")}
      </h2>
      <p className="mt-2 text-muted">{t("admin.sources.add.lead")}</p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field id="ref-craft_slug" label={t("admin.sources.add.craft")} error={error("craft_slug")}>
            <select
              id="ref-craft_slug"
              className="field"
              value={draft.craft_slug}
              onChange={(event) => set("craft_slug", event.target.value)}
              aria-invalid={wrong.includes("craft_slug") ? true : undefined}
              aria-describedby={describedBy("craft_slug")}
            >
              <option value="">{t("admin.sources.add.chooseCraft")}</option>
              {crafts.map((craft) => (
                <option key={craft.slug} value={craft.slug}>
                  {craft.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field id="ref-title" label={t("admin.sources.add.name")} error={error("title")}>
          <input
            id="ref-title"
            className="field"
            value={draft.title}
            onChange={(event) => set("title", event.target.value)}
            maxLength={200}
            dir="auto"
            autoComplete="off"
            aria-invalid={wrong.includes("title") ? true : undefined}
            aria-describedby={describedBy("title")}
          />
        </Field>
        <Field id="ref-creator" label={t("admin.sources.add.creator")} error={error("creator")}>
          <input
            id="ref-creator"
            className="field"
            value={draft.creator}
            onChange={(event) => set("creator", event.target.value)}
            maxLength={160}
            dir="auto"
            autoComplete="off"
            aria-invalid={wrong.includes("creator") ? true : undefined}
            aria-describedby={describedBy("creator")}
          />
        </Field>
        <div className="sm:col-span-2">
          <Field
            id="ref-url"
            label={t("admin.sources.add.url")}
            help={t("admin.sources.add.urlHelp")}
            error={error("url")}
          >
            <input
              id="ref-url"
              type="url"
              inputMode="url"
              className="field"
              value={draft.url}
              onChange={(event) => set("url", event.target.value)}
              maxLength={2000}
              dir="ltr"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={wrong.includes("url") ? true : undefined}
              aria-describedby={describedBy("url", true)}
            />
          </Field>
        </div>
        <Field id="ref-language" label={t("admin.sources.add.language")}>
          <select
            id="ref-language"
            className="field"
            value={draft.language}
            onChange={(event) => set("language", event.target.value as ReferenceDraft["language"])}
          >
            {LOCALES.map((code) => (
              <option key={code} value={code}>
                {capital(t(`tongue.${code}`))}
              </option>
            ))}
          </select>
        </Field>
        <Field id="ref-license" label={t("admin.sources.add.license")}>
          <input
            id="ref-license"
            className="field"
            value={draft.license}
            onChange={(event) => set("license", event.target.value)}
            maxLength={120}
            dir="auto"
            autoComplete="off"
          />
        </Field>
        <div className="sm:col-span-2">
          <Field
            id="ref-rights_status"
            label={t("admin.sources.add.rights")}
            help={t(`admin.rights.says.${draft.rights_status}`)}
            error={error("rights_status")}
          >
            <select
              id="ref-rights_status"
              className="field"
              value={draft.rights_status}
              onChange={(event) => set("rights_status", event.target.value as ReferenceDraft["rights_status"])}
              aria-invalid={wrong.includes("rights_status") ? true : undefined}
              aria-describedby={describedBy("rights_status", true)}
            >
              {REFERENCE_RIGHTS.map((status) => (
                <option key={status} value={status}>
                  {t(`admin.rights.name.${status}`)}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>

      <div className="mt-4">
        <Problem id="ref-problem">{failure}</Problem>
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button type="submit" className="btn btn-env" busy={busy}>
          {busy ? t("admin.sources.add.sending") : t("admin.sources.add.send")}
        </Button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          {t("action.cancel")}
        </button>
      </div>
    </form>
  );
}

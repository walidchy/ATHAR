"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/Button";
import { Choice, Field, Problem, useTrouble } from "@/components/form";
import { LevelStar } from "@/components/ui";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import { checkNomination, NOMINATION, type NominationDraft, type NominationProblem } from "@/lib/contribute";

const RELATIONS = ["practitioner", "family", "witness", "research"] as const;
const BLANK: NominationDraft = { name: "", place: "", description: "", relation: "witness", evidence_url: "" };
/** the field each problem belongs to, in the order of the form */
const FIELD: Record<NominationProblem, string> = { name: "craft", description: "about", evidence_url: "link" };

/** Anyone may name a craft the wall does not have. The proposal waits for a reviewer; nothing is shown before. */
export function NominateForm() {
  const { t, locale } = useT();
  const trouble = useTrouble();
  const [draft, setDraft] = useState<NominationDraft>(BLANK);
  const [problems, setProblems] = useState<NominationProblem[]>([]);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const [received, setReceived] = useState<string | null>(null);
  /** an address the server would not take: only it can tell a public page from a private one */
  const [refused, setRefused] = useState<string | null>(null);
  const done = useRef<HTMLDivElement>(null);
  const set = <K extends keyof NominationDraft>(key: K, value: NominationDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  // what the last try to send found, less what has been put right since: a sentence leaves with its cause
  const open = checkNomination(draft);
  const said = (problem: NominationProblem) =>
    (problems.includes(problem) && open.includes(problem)) ||
    (problem === "evidence_url" && refused !== null && refused === draft.evidence_url.trim())
      ? t(`record.name.error.${problem}`, { n: NOMINATION.description })
      : undefined;

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const found = checkNomination(draft);
    setProblems(found);
    setFailure("");
    if (found.length) {
      document.getElementById(FIELD[found[0]])?.focus();
      return;
    }
    setBusy(true);
    try {
      await api.post("/nominations", {
        name: draft.name.trim(),
        place: draft.place.trim(),
        description: draft.description.trim(),
        relation: draft.relation,
        evidence_url: draft.evidence_url.trim(),
        language: locale,
      });
      setReceived(draft.name.trim());
      setDraft(BLANK);
      // the form is gone: the answer takes the focus, so it is read out and the keyboard stays where the eye is
      requestAnimationFrame(() => done.current?.focus());
    } catch (error) {
      if (error instanceof ApiError && error.status === 422 && typeof error.detail === "string" && draft.evidence_url) {
        setRefused(draft.evidence_url.trim());
        document.getElementById(FIELD.evidence_url)?.focus();
      } else setFailure(trouble(error, { 422: t("record.name.error.refused") }));
    } finally {
      setBusy(false);
    }
  };

  if (received !== null)
    return (
      <div ref={done} tabIndex={-1} role="status" className="panel mt-6 flex gap-4 p-6 outline-none">
        <LevelStar level="named" size={40} className="mt-1" />
        <div>
          <h2 className="text-2xl">{t("record.name.done", { name: received })}</h2>
          <p className="mt-2 text-muted">{t("record.name.doneBody")}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" className="btn btn-env" onClick={() => setReceived(null)}>
              {t("record.name.again")}
            </button>
            <Link href="/crafts" className="btn btn-ghost">
              {t("record.name.atlas")}
            </Link>
          </div>
        </div>
      </div>
    );

  return (
    <form onSubmit={send} noValidate className="mt-6 max-w-[40rem] space-y-5">
      <Field id="craft" label={t("record.name.craft")} help={t("record.name.craftHelp")} error={said("name")}>
        <input
          id="craft"
          className="field"
          value={draft.name}
          onChange={(event) => set("name", event.target.value)}
          maxLength={160}
          autoComplete="off"
          required
          aria-invalid={said("name") ? true : undefined}
          aria-describedby={said("name") ? "craft-error" : "craft-help"}
        />
      </Field>
      <Field id="place" label={t("record.name.place")} help={t("record.name.placeHelp")}>
        <input
          id="place"
          className="field"
          value={draft.place}
          onChange={(event) => set("place", event.target.value)}
          maxLength={160}
          autoComplete="off"
          aria-describedby="place-help"
        />
      </Field>
      <Field
        id="about"
        label={t("record.name.about")}
        help={t("record.name.aboutHelp", { n: NOMINATION.description })}
        error={said("description")}
      >
        <textarea
          id="about"
          className="field"
          rows={5}
          value={draft.description}
          onChange={(event) => set("description", event.target.value)}
          maxLength={NOMINATION.descriptionMax}
          required
          aria-invalid={said("description") ? true : undefined}
          aria-describedby={said("description") ? "about-error" : "about-help"}
        />
      </Field>
      <fieldset>
        <legend className="label">{t("record.name.relation")}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {RELATIONS.map((relation) => (
            <Choice
              key={relation}
              id={`relation-${relation}`}
              name="relation"
              checked={draft.relation === relation}
              onChange={() => set("relation", relation)}
            >
              {t(`record.name.relations.${relation}`)}
            </Choice>
          ))}
        </div>
      </fieldset>
      <Field id="link" label={t("record.name.link")} help={t("record.name.linkHelp")} error={said("evidence_url")}>
        <input
          id="link"
          type="url"
          inputMode="url"
          dir="ltr"
          className="field"
          value={draft.evidence_url}
          onChange={(event) => set("evidence_url", event.target.value)}
          maxLength={500}
          placeholder="https://"
          autoComplete="off"
          aria-invalid={said("evidence_url") ? true : undefined}
          aria-describedby={said("evidence_url") ? "link-error" : "link-help"}
        />
      </Field>
      <Problem id="nominate-problem">{failure}</Problem>
      <Button type="submit" className="btn btn-env" busy={busy}>
        {busy ? t("record.name.sending") : t("record.name.send")}
      </Button>
    </form>
  );
}

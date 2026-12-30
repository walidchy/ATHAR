"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/Button";
import { Choice, Field, Outcome, Problem, Tick, useTrouble } from "@/components/form";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import {
  checkPlace,
  LIMITS,
  PLACE_FIELDS,
  placeHref,
  placesOf,
  refusalOf,
  type Fault,
  type Faults,
  type OwnPlace,
  type PlaceDraft,
  type PlaceField,
  type PlaceForm,
} from "@/lib/beside";
import { capital, cx } from "@/lib/format";

/** The fields that have a sentence of their own for when nothing is written in them. */
type Named = "craft" | "maker" | "city" | "languages" | "rhythm" | "contact" | "own" | "agreed";

/**
 * A practitioner opens a place beside them. Nothing of it is shown before a reviewer has read it, and how to reach
 * them is never among what everybody reads: the form says so field by field, and refuses a telephone number or an
 * address anywhere else.
 */
export function OpenForm({ form, name, craft }: { form: PlaceForm; name: string; craft: string }) {
  const { t, locale } = useT();
  const trouble = useTrouble();
  const [draft, setDraft] = useState<PlaceDraft>({
    craft,
    maker: name,
    city: "",
    languages: [],
    teaches: "",
    asks: "",
    rhythm: "",
    places: "1",
    pay: "agree",
    pay_note: "",
    contact: "",
    own: false,
    agreed: false,
  });
  const [tried, setTried] = useState<Faults<PlaceField>>({});
  /** what the server would not take in a field, for as long as the field still says it */
  const [refused, setRefused] = useState<{ field: PlaceField; text: string } | null>(null);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const [opened, setOpened] = useState<OwnPlace | null>(null);
  const set = <K extends keyof PlaceDraft>(key: K, value: PlaceDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  // what the last try to send found, less what has been put right since: a sentence leaves with its cause
  const open = checkPlace(draft, form.most_places);
  const fault = (field: PlaceField): Fault | undefined =>
    refused?.field === field && refused.text === String(draft[field]) ? "reach" : tried[field] && open[field];
  const said = (field: PlaceField): string | undefined => {
    const what = fault(field);
    if (!what) return undefined;
    if (what === "reach") return t("beside.open.error.reach");
    if (field === "teaches") return t("beside.open.error.teaches", { n: LIMITS.teaches.min });
    if (field === "places") return t("beside.open.error.places", { n: form.most_places });
    if (what === "short") return t("beside.open.error.short");
    return t(`beside.open.error.${field as Named}`);
  };
  const focusOn = (field: PlaceField) =>
    document.getElementById(field === "languages" ? `place-language-${form.languages[0]}` : `place-${field}`)?.focus();

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const found = checkPlace(draft, form.most_places);
    setTried(found);
    setFailure("");
    const first = PLACE_FIELDS.find((field) => found[field]);
    if (first) {
      focusOn(first);
      return;
    }
    setBusy(true);
    try {
      const place = await api.post<OwnPlace>("/apprenticeships", {
        craft: draft.craft,
        maker: draft.maker.trim(),
        city: draft.city.trim(),
        languages: draft.languages,
        teaches: draft.teaches.trim(),
        asks: draft.asks.trim(),
        rhythm: draft.rhythm.trim(),
        places: placesOf(draft.places, form.most_places),
        pay: draft.pay,
        pay_note: draft.pay_note.trim(),
        contact: draft.contact.trim(),
        language: locale,
        own: draft.own,
        agreed: draft.agreed,
      });
      setOpened(place);
    } catch (error) {
      const refusal = error instanceof ApiError ? refusalOf(error.detail) : null;
      const field = PLACE_FIELDS.find((each) => each === refusal?.field);
      if (refusal?.problem === "contact" && field) {
        setRefused({ field, text: String(draft[field]) });
        focusOn(field);
      } else {
        const unread = t("beside.open.error.refused");
        setFailure(trouble(error, { 404: unread, 409: t("beside.open.error.many"), 422: unread }));
      }
    } finally {
      setBusy(false);
    }
  };

  if (opened)
    return (
      <Outcome className="panel mt-8 max-w-[46rem] p-6">
        <h2 className="text-2xl">{t("beside.open.done")}</h2>
        <p className="mt-2 text-muted">{t("beside.open.doneBody")}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href={placeHref(opened.id)} className="btn btn-env">
            {t("beside.open.see")}
          </Link>
          <Link href="/apprenticeships" className="btn btn-ghost">
            {t("beside.open.back")}
          </Link>
        </div>
      </Outcome>
    );

  const described = (field: PlaceField) => `place-${field}-${said(field) ? "error" : "help"}`;
  const line = (field: "maker" | "city" | "rhythm" | "contact", label: string, help: string) => (
    <Field id={`place-${field}`} label={label} help={help} error={said(field)}>
      <input
        id={`place-${field}`}
        className="field"
        value={draft[field]}
        onChange={(event) => set(field, event.target.value)}
        maxLength={LIMITS[field].max}
        autoComplete="off"
        dir="auto"
        required
        aria-invalid={said(field) ? true : undefined}
        aria-describedby={described(field)}
      />
    </Field>
  );
  const lines = (field: "teaches" | "asks" | "pay_note", label: string, help: string, rows: number) => (
    <Field id={`place-${field}`} label={label} help={help} error={said(field)}>
      <textarea
        id={`place-${field}`}
        className="field"
        rows={rows}
        value={draft[field]}
        onChange={(event) => set(field, event.target.value)}
        maxLength={LIMITS[field].max}
        dir="auto"
        required={field === "teaches"}
        aria-invalid={said(field) ? true : undefined}
        aria-describedby={described(field)}
      />
    </Field>
  );

  return (
    <form onSubmit={send} noValidate className="mt-8 max-w-[40rem] space-y-5">
      <Field id="place-craft" label={t("beside.open.craft")} help={t("beside.open.craftHelp")} error={said("craft")}>
        <select
          id="place-craft"
          className="field"
          value={draft.craft}
          onChange={(event) => set("craft", event.target.value)}
          required
          aria-invalid={said("craft") ? true : undefined}
          aria-describedby={described("craft")}
        >
          <option value="">{t("beside.open.craftPick")}</option>
          {form.crafts.map((each) => (
            <option key={each.slug} value={each.slug}>
              {each.name}
            </option>
          ))}
        </select>
      </Field>
      {line("maker", t("beside.open.maker"), t("beside.open.makerHelp"))}
      {line("city", t("beside.open.city"), t("beside.open.cityHelp"))}
      <fieldset aria-describedby={said("languages") ? "place-languages-error" : undefined}>
        <legend className="label">{t("beside.open.languages")}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {form.languages.map((code) => {
            const on = draft.languages.includes(code);
            return (
              <label
                key={code}
                htmlFor={`place-language-${code}`}
                className={cx("flex cursor-pointer items-center gap-3 border p-3", on ? "border-env" : "border-line")}
              >
                <input
                  id={`place-language-${code}`}
                  type="checkbox"
                  className="h-4 w-4 shrink-0"
                  checked={on}
                  onChange={() =>
                    set("languages", on ? draft.languages.filter((each) => each !== code) : [...draft.languages, code])
                  }
                  style={{ accentColor: "var(--env-accent)" }}
                />
                <span className="font-medium">{capital(t(`tongue.${code}`))}</span>
              </label>
            );
          })}
        </div>
        {said("languages") && (
          <p id="place-languages-error" className="mt-1.5 text-sm font-medium text-warn">
            {said("languages")}
          </p>
        )}
      </fieldset>
      {lines("teaches", t("beside.open.teaches"), t("beside.open.teachesHelp", { n: LIMITS.teaches.min }), 6)}
      {lines("asks", t("beside.open.asks"), t("beside.open.asksHelp"), 3)}
      {line("rhythm", t("beside.open.rhythm"), t("beside.open.rhythmHelp"))}
      <Field
        id="place-places"
        label={t("beside.open.places")}
        help={t("beside.open.placesHelp", { n: form.most_places })}
        error={said("places")}
      >
        <input
          id="place-places"
          className="field max-w-[8rem] tabular-nums"
          inputMode="numeric"
          dir="ltr"
          value={draft.places}
          onChange={(event) => set("places", event.target.value)}
          maxLength={3}
          autoComplete="off"
          required
          aria-invalid={said("places") ? true : undefined}
          aria-describedby={described("places")}
        />
      </Field>
      <fieldset>
        <legend className="label">{t("beside.open.pay")}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {form.pays.map((pay) => (
            <Choice
              key={pay}
              id={`place-pay-${pay}`}
              name="place-pay"
              checked={draft.pay === pay}
              onChange={() => set("pay", pay)}
            >
              {t(`beside.place.pay.${pay}`)}
            </Choice>
          ))}
        </div>
      </fieldset>
      {lines("pay_note", t("beside.open.payNote"), t("beside.open.payNoteHelp"), 2)}
      {line("contact", t("beside.open.contact"), t("beside.open.contactHelp"))}
      <div className="space-y-2">
        <Tick
          id="place-own"
          checked={draft.own}
          onChange={(own) => set("own", own)}
          label={t("beside.open.own")}
          help={said("own") ?? t("beside.open.ownHelp")}
          invalid={Boolean(said("own"))}
        />
        <Tick
          id="place-agreed"
          checked={draft.agreed}
          onChange={(agreed) => set("agreed", agreed)}
          label={t("beside.open.agreed")}
          help={said("agreed") ?? t("beside.open.agreedHelp")}
          invalid={Boolean(said("agreed"))}
        />
      </div>
      <Problem id="place-problem">{failure}</Problem>
      <Button type="submit" className="btn btn-env" busy={busy}>
        {busy ? t("beside.open.sending") : t("beside.open.send")}
      </Button>
    </form>
  );
}

"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/Button";
import { Confirm, Field, Outcome, Problem, Tick, useAsking, useTrouble } from "@/components/form";
import { useToast } from "@/components/Providers";
import { StandingMark } from "@/components/record/StandingMark";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import {
  ASK_FIELDS,
  checkAsk,
  LIMITS,
  notebookHref,
  refusalOf,
  REQUEST_SIGN,
  together,
  type AskDraft,
  type AskField,
  type Faults,
  type Place,
  type PlaceRequest,
} from "@/lib/beside";
import { formatDate } from "@/lib/format";
import { useServed } from "@/lib/fresh";

/**
 * What a signed-in reader may do about a place: ask for it, read where their request stands, or take it back.
 * How to reach them goes to the practitioner with a yes, and not before: the form says so under the field.
 */
export function Asking({ place, request: served }: { place: Place; request: PlaceRequest | null }) {
  const { t, locale } = useT();
  const trouble = useTrouble();
  const toast = useToast();
  const [request, setRequest] = useServed(served);
  const [fresh, setFresh] = useState(false);
  const [draft, setDraft] = useState<AskDraft>({ message: "", reach: "", adult: false });
  const [tried, setTried] = useState<Faults<AskField>>({});
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const { asking, ask, close } = useAsking<"withdraw">();

  const open = checkAsk(draft);
  const said = (field: AskField): string | undefined => {
    if (!tried[field] || !open[field]) return undefined;
    if (field === "message") return t("beside.ask.error.message", { n: LIMITS.message.min });
    return t(`beside.ask.error.${field}`);
  };

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const found = checkAsk(draft);
    setTried(found);
    setFailure("");
    const first = ASK_FIELDS.find((field) => found[field]);
    if (first) {
      document.getElementById(`ask-${first}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      const sent = await api.post<PlaceRequest>(`/apprenticeships/${place.id}/requests`, {
        message: draft.message.trim(),
        reach: draft.reach.trim(),
        adult: draft.adult,
      });
      setFresh(true);
      setRequest(sent);
    } catch (error) {
      const problem = error instanceof ApiError ? refusalOf(error.detail)?.problem : undefined;
      const known = problem === "asked" || problem === "full" || problem === "many" || problem === "adult";
      setFailure(known ? t(`beside.ask.error.${problem}`) : trouble(error, { 404: t("beside.ask.error.gone") }));
    } finally {
      setBusy(false);
    }
  };

  const withdraw = async () => {
    if (busy || !request) return;
    setBusy(true);
    setFailure("");
    try {
      const back = await api.post<PlaceRequest>(`/apprenticeships/requests/${request.id}/withdraw`);
      close(true);
      setFresh(true);
      setRequest(back);
      toast(t("beside.ask.withdrawn"));
    } catch (error) {
      setFailure(trouble(error));
    } finally {
      setBusy(false);
    }
  };

  if (request && request.status !== "withdrawn") {
    // what stands where the form was takes the keyboard once; a page opened on a request already made leaves it alone
    const Box = fresh ? Outcome : "div";
    return (
      <Box key="state" className="panel p-5">
        <h2 className="text-xl">{t(`beside.ask.state.${request.status}`)}</h2>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          <StandingMark standing={REQUEST_SIGN[request.status]} label={t(`beside.ask.status.${request.status}`)} />
          <span>{t("beside.ask.sentOn", { date: formatDate(request.created_at, locale) })}</span>
        </p>
        {request.answer && (
          <p className="written mt-3 whitespace-pre-line" dir="auto">
            {t("beside.ask.answer", { answer: request.answer })}
          </p>
        )}
        {request.status === "declined" && <p className="mt-3 text-muted">{t("beside.ask.declinedBody")}</p>}
        <div className="mt-4">
          {together(request.status) ? (
            <Link href={notebookHref(request.id)} className="btn btn-env">
              {t("beside.ask.notebook")}
            </Link>
          ) : request.status === "declined" ? (
            <Link href={`/apprenticeships?craft=${place.craft.slug}`} className="btn btn-ghost btn-sm">
              {t("beside.ask.others")}
            </Link>
          ) : asking ? (
            <Confirm
              id="ask-withdraw"
              title={t("beside.ask.withdrawAsk")}
              body={t("beside.ask.withdrawBody")}
              yes={t("beside.ask.withdraw")}
              no={t("beside.ask.keep")}
              busy={busy}
              onYes={() => void withdraw()}
              onNo={() => close()}
            />
          ) : (
            <button
              type="button"
              id="ask-back"
              className="btn btn-ghost btn-sm"
              onClick={() => ask("withdraw", "ask-back")}
            >
              {t("beside.ask.withdraw")}
            </button>
          )}
        </div>
        <div className="mt-3 empty:hidden">
          <Problem id="ask-problem">{failure}</Problem>
        </div>
      </Box>
    );
  }

  if (!place.left)
    return (
      <div className="panel p-5">
        <h2 className="text-xl">{t("beside.ask.title")}</h2>
        <p className="mt-2 text-muted">{t("beside.ask.full")}</p>
      </div>
    );

  const Form = fresh ? Outcome : "div";
  return (
    <Form key="form" className="panel p-5">
      <h2 className="text-xl">{t("beside.ask.title")}</h2>
      {request && <p className="mt-2 text-sm text-muted">{t("beside.ask.state.withdrawn")}</p>}
      <form onSubmit={send} noValidate className="mt-4 space-y-4">
        <Field
          id="ask-message"
          label={t("beside.ask.message")}
          help={t("beside.ask.messageHelp", { n: LIMITS.message.min })}
          error={said("message")}
        >
          <textarea
            id="ask-message"
            className="field"
            rows={6}
            value={draft.message}
            onChange={(event) => setDraft((current) => ({ ...current, message: event.target.value }))}
            maxLength={LIMITS.message.max}
            dir="auto"
            required
            aria-invalid={said("message") ? true : undefined}
            aria-describedby={`ask-message-${said("message") ? "error" : "help"}`}
          />
        </Field>
        <Field id="ask-reach" label={t("beside.ask.reach")} help={t("beside.ask.reachHelp")} error={said("reach")}>
          <input
            id="ask-reach"
            className="field"
            value={draft.reach}
            onChange={(event) => setDraft((current) => ({ ...current, reach: event.target.value }))}
            maxLength={LIMITS.reach.max}
            autoComplete="off"
            dir="auto"
            required
            aria-invalid={said("reach") ? true : undefined}
            aria-describedby={`ask-reach-${said("reach") ? "error" : "help"}`}
          />
        </Field>
        <Tick
          id="ask-adult"
          checked={draft.adult}
          onChange={(adult) => setDraft((current) => ({ ...current, adult }))}
          label={t("beside.ask.adult")}
          help={said("adult") ?? t("beside.ask.adultHelp")}
          invalid={Boolean(said("adult"))}
        />
        <Problem id="ask-problem">{failure}</Problem>
        <Button type="submit" className="btn btn-env" busy={busy}>
          {busy ? t("beside.ask.sending") : t("beside.ask.send")}
        </Button>
      </form>
    </Form>
  );
}

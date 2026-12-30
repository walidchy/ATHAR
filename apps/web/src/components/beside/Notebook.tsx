"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/Button";
import { AskInRow, Choice, Confirm, Field, handOver, Problem, useAsking, useTrouble } from "@/components/form";
import { useToast } from "@/components/Providers";
import { PieceThumb } from "@/components/space/PieceThumb";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import {
  amountOf,
  checkPayment,
  CURRENCIES,
  erasable,
  LIMITS,
  payDays,
  refusalOf,
  threads,
  type Currency,
  type Entry,
  type Notebook,
  type Side,
} from "@/lib/beside";
import { apart, formatDate, money } from "@/lib/format";
import { useServed } from "@/lib/fresh";
import type { PieceLooks } from "@/lib/pieces";

type Kind = "note" | "piece" | "payment";

/**
 * The notebook two people keep once a practitioner has said yes: notes, pieces the learner shows from a bench with the
 * practitioner's remarks under them, and the sums they say were paid from hand to hand. Each line names who wrote it.
 * A payment counts as agreed only once the other person has confirmed it, and nothing both have built on is taken out.
 */
export function NotebookLines({
  book: served,
  looks,
  today,
}: {
  book: Notebook;
  looks: PieceLooks;
  /** the day on the server, as 2026-12-29: the page and the form then name the same one */
  today: string;
}) {
  const { t } = useT();
  const router = useRouter();
  const [book, setBook] = useServed(served);
  const live = book.status === "accepted";
  const names: Record<Side, string> = { learner: book.learner, practitioner: book.opening.maker };
  // what the server sends again holds the sums and the drawings: what is put here meanwhile only answers at once
  const put = (change: (entries: Entry[]) => Entry[]) => {
    setBook((current) => ({ ...current, entries: change(current.entries) }));
    router.refresh();
  };
  const lines = threads(book.entries);

  return (
    <div>
      <section aria-labelledby="lines-title">
        <h2 id="lines-title" tabIndex={-1} className="text-2xl outline-none">
          {t("beside.book.lines")}
        </h2>
        {lines.length === 0 ? (
          <p className="mt-3 max-w-[62ch] text-muted">{t("beside.book.empty")}</p>
        ) : (
          <ol className="mt-5 divide-y divide-line border-y border-line">
            {lines.map(({ entry, remarks }) => (
              <Line
                key={entry.id}
                entry={entry}
                remarks={remarks}
                names={names}
                looks={looks}
                live={live}
                book={book.id}
                onPut={put}
              />
            ))}
          </ol>
        )}
      </section>

      {live && <Composer book={book} today={today} onWritten={(entry) => put((entries) => [...entries, entry])} />}
    </div>
  );
}

/** Who wrote a line and when, in a sentence: a notebook is read long after, by either of the two. */
function Line({
  entry,
  remarks,
  names,
  looks,
  live,
  book,
  onPut,
}: {
  entry: Entry;
  remarks: Entry[];
  names: Record<Side, string>;
  looks: PieceLooks;
  live: boolean;
  book: string;
  onPut: (change: (entries: Entry[]) => Entry[]) => void;
}) {
  const { t, locale } = useT();
  const trouble = useTrouble();
  const toast = useToast();
  const { asking, ask, close } = useAsking<string>();
  const [busy, setBusy] = useState(false);
  const [under, setUnder] = useState(false);
  const [remark, setRemark] = useState("");
  const [failure, setFailure] = useState("");
  const id = `line-${entry.id.slice(0, 8)}`;
  const who = { name: apart(names[entry.by]), date: formatDate(entry.created_at, locale) };

  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    setFailure("");
    try {
      const done = await api.post<Entry>(`/apprenticeships/entries/${entry.id}/confirm`);
      toast(t("beside.book.confirmed"));
      handOver(`${id}-head`);
      onPut((entries) => entries.map((each) => (each.id === done.id ? done : each)));
    } catch (error) {
      setFailure(trouble(error));
    } finally {
      setBusy(false);
    }
  };

  const erase = async (line: Entry) => {
    if (busy) return;
    setBusy(true);
    setFailure("");
    try {
      await api.del(`/apprenticeships/entries/${line.id}`);
      toast(t("beside.book.erased"));
      close(true);
      // the line goes, and its button with it: the head of what is left takes the keyboard
      handOver(line.id === entry.id ? "lines-title" : `${id}-head`);
      onPut((entries) => entries.filter((each) => each.id !== line.id && each.parent !== line.id));
    } catch (error) {
      const problem = error instanceof ApiError ? refusalOf(error.detail)?.problem : undefined;
      const known = problem === "agreed" || problem === "answered";
      close();
      setFailure(known ? t(`beside.book.error.${problem}`) : trouble(error));
    } finally {
      setBusy(false);
    }
  };

  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setFailure("");
    if (!remark.trim()) {
      setFailure(t("beside.book.error.empty"));
      return;
    }
    setBusy(true);
    try {
      const written = await api.post<Entry>(`/apprenticeships/requests/${book}/entries`, {
        kind: "remark",
        parent_id: entry.id,
        text: remark.trim(),
      });
      toast(t("beside.book.written"));
      setRemark("");
      setUnder(false);
      handOver(`${id}-head`);
      onPut((entries) => [...entries, written]);
    } catch (error) {
      const problem = error instanceof ApiError ? refusalOf(error.detail)?.problem : undefined;
      const known = problem === "closed" || problem === "many";
      setFailure(known ? t(`beside.book.error.${problem}`) : trouble(error));
    } finally {
      setBusy(false);
    }
  };

  /** The button that takes a line out, or the question it raises. */
  const taking = (line: Entry, others: Entry[]) =>
    live &&
    erasable(line, others) &&
    (asking === line.id ? (
      <AskInRow
        question={t("beside.book.eraseAsk")}
        yes={t("action.delete")}
        busy={busy}
        onYes={() => void erase(line)}
        onNo={() => close()}
      />
    ) : (
      <button
        type="button"
        id={`erase-${line.id.slice(0, 8)}`}
        className="link link-quiet text-sm text-muted"
        onClick={() => ask(line.id, `erase-${line.id.slice(0, 8)}`)}
      >
        {t("beside.book.erase")}
      </button>
    ));

  const head =
    entry.kind === "payment" && entry.payer && entry.amount !== null && entry.currency
      ? t(`beside.book.paid.${entry.payer}`, {
          ...who,
          amount: apart(money(entry.amount, entry.currency, locale)),
          day: formatDate(entry.paid_on, locale),
        })
      : entry.kind === "piece"
        ? t("beside.book.showed", who)
        : t("beside.book.wrote", who);

  return (
    <li className="py-5">
      <p id={`${id}-head`} tabIndex={-1} className="text-sm text-muted outline-none">
        {head}
      </p>

      {entry.kind === "piece" &&
        (entry.piece ? (
          <div className="mt-3 grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-5 sm:grid-cols-[7rem_minmax(0,1fr)]">
            <div className="aspect-square w-full self-start overflow-hidden border border-line">
              <PieceThumb
                piece={entry.piece}
                looks={looks}
                label={t("beside.book.picture", { title: entry.piece.title })}
                className="h-full w-full"
              />
            </div>
            <div className="min-w-0">
              <h3 className="text-lg">
                <bdi>{entry.piece.title}</bdi>
              </h3>
              <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-muted">
                <bdi>{entry.piece.bench}</bdi>
                <bdi>{entry.piece.exercise}</bdi>
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  {entry.piece.passed ? <Check size={15} aria-hidden="true" /> : <X size={15} aria-hidden="true" />}
                  {t(entry.piece.passed ? "space.kept.passed" : "space.kept.notPassed")}
                </span>
                <span className="tabular-nums">{t("space.kept.score", { score: Math.round(entry.piece.score) })}</span>
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-muted">{t("beside.book.gonePiece")}</p>
        ))}

      {entry.text && (
        <p className="written mt-3 max-w-[68ch] whitespace-pre-line" dir="auto">
          {entry.text}
        </p>
      )}

      {entry.kind === "payment" && (
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <span className="inline-flex items-center gap-1.5 font-medium">
            {entry.confirmed_at && <Check size={15} aria-hidden="true" />}
            {t(entry.confirmed_at ? "beside.book.both" : "beside.book.one")}
          </span>
          {live && !entry.mine && !entry.confirmed_at && (
            <Button className="btn btn-env btn-sm" busy={busy} onClick={() => void confirm()}>
              {t("beside.book.confirm")}
            </Button>
          )}
        </p>
      )}

      {remarks.length > 0 && (
        <ol className="mt-4 space-y-3 border-s-2 border-line ps-4">
          {remarks.map((each) => (
            <li key={each.id}>
              <p className="text-sm text-muted">
                {t("beside.book.wrote", {
                  name: apart(names[each.by]),
                  date: formatDate(each.created_at, locale),
                })}
              </p>
              <p className="written mt-1 max-w-[66ch] whitespace-pre-line" dir="auto">
                {each.text}
              </p>
              <div className="mt-1 empty:hidden">{taking(each, [])}</div>
            </li>
          ))}
        </ol>
      )}

      {live && entry.kind === "piece" && (
        <div className="mt-4">
          {under ? (
            <form onSubmit={add} noValidate className="max-w-[40rem] space-y-3">
              <Field id={`${id}-remark`} label={t("beside.book.remark")}>
                <textarea
                  id={`${id}-remark`}
                  className="field"
                  rows={3}
                  value={remark}
                  onChange={(event) => setRemark(event.target.value)}
                  maxLength={LIMITS.line.max}
                  dir="auto"
                  required
                  autoFocus
                />
              </Field>
              <div className="flex flex-wrap gap-3">
                <Button type="submit" className="btn btn-env btn-sm" busy={busy}>
                  {t("beside.book.add")}
                </Button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setUnder(false);
                    setFailure("");
                    handOver(`${id}-head`);
                  }}
                >
                  {t("action.cancel")}
                </button>
              </div>
            </form>
          ) : (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setUnder(true)}>
              {t("beside.book.under")}
            </button>
          )}
        </div>
      )}

      <div className="mt-3 empty:hidden">{taking(entry, remarks)}</div>
      <div className="mt-3 empty:hidden">
        <Problem id={`${id}-problem`}>{failure}</Problem>
      </div>
    </li>
  );
}

/** What either of the two adds: a note, a payment, and for the learner a piece kept at a bench. */
function Composer({ book, today, onWritten }: { book: Notebook; today: string; onWritten: (entry: Entry) => void }) {
  const { t } = useT();
  const trouble = useTrouble();
  const toast = useToast();
  const kinds: Kind[] = book.role === "learner" ? ["note", "piece", "payment"] : ["note", "payment"];
  const [kind, setKind] = useState<Kind>("note");
  const [text, setText] = useState("");
  const [piece, setPiece] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Currency>("MAD");
  const [paidOn, setPaidOn] = useState(today);
  // a stipend is paid by the practitioner and a fee by the learner; otherwise the one who writes is the likelier payer
  const [payer, setPayer] = useState<Side>(
    book.opening.pay === "stipend" ? "practitioner" : book.opening.pay === "fee" ? "learner" : book.role,
  );
  const [tried, setTried] = useState(false);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const days = payDays(today);

  const wrong = {
    text: kind === "note" && !text.trim(),
    piece: kind === "piece" && !piece,
    amount: kind === "payment" && checkPayment({ amount, paid_on: paidOn }, today).includes("amount"),
    day: kind === "payment" && checkPayment({ amount, paid_on: paidOn }, today).includes("day"),
  };
  const said = (field: keyof typeof wrong, sentence: string) => (tried && wrong[field] ? sentence : undefined);
  const errors = {
    text: said("text", t("beside.book.error.empty")),
    piece: said("piece", t("beside.book.error.piece")),
    amount: said("amount", t("beside.book.error.amount")),
    day: said("day", t("beside.book.error.day")),
  };

  const choose = (next: Kind) => {
    setKind(next);
    setTried(false);
    setFailure("");
  };

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setTried(true);
    setFailure("");
    const first = (["text", "piece", "amount", "day"] as const).find((field) => wrong[field]);
    if (first) {
      document.getElementById(`write-${first}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      const entry = await api.post<Entry>(`/apprenticeships/requests/${book.id}/entries`, {
        kind,
        text: text.trim(),
        ...(kind === "piece" ? { piece_id: piece } : {}),
        ...(kind === "payment" ? { amount: amountOf(amount)?.toFixed(2), currency, paid_on: paidOn, payer } : {}),
      });
      toast(t("beside.book.written"));
      setText("");
      setPiece("");
      setAmount("");
      setTried(false);
      onWritten(entry);
    } catch (error) {
      const problem = error instanceof ApiError ? refusalOf(error.detail)?.problem : undefined;
      const known = problem === "closed" || problem === "many" || problem === "day";
      setFailure(known ? t(`beside.book.error.${problem}`) : trouble(error, { 404: t("beside.book.error.piece") }));
    } finally {
      setBusy(false);
    }
  };

  const words = (label: string, help: string | undefined, required: boolean) => (
    <Field id="write-text" label={label} help={help} error={errors.text}>
      <textarea
        id="write-text"
        className="field"
        rows={required ? 4 : 2}
        value={text}
        onChange={(event) => setText(event.target.value)}
        maxLength={LIMITS.line.max}
        dir="auto"
        required={required}
        aria-invalid={errors.text ? true : undefined}
        aria-describedby={errors.text ? "write-text-error" : help ? "write-text-help" : undefined}
      />
    </Field>
  );

  return (
    <section aria-labelledby="write-title" className="mt-12">
      <h2 id="write-title" className="text-2xl">
        {t("beside.book.write")}
      </h2>
      <form onSubmit={send} noValidate className="mt-4 max-w-[40rem] space-y-4">
        <fieldset>
          <legend className="sr-only">{t("beside.book.write")}</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {kinds.map((each) => (
              <Choice
                key={each}
                id={`write-kind-${each}`}
                name="write-kind"
                checked={kind === each}
                onChange={() => choose(each)}
              >
                {t(`beside.book.kind.${each}`)}
              </Choice>
            ))}
          </div>
        </fieldset>

        {kind === "note" && words(t("beside.book.note"), t("beside.book.noteHelp"), true)}

        {kind === "piece" &&
          (book.pieces.length === 0 ? (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <p className="max-w-[52ch] text-muted">{t("beside.book.noPiece")}</p>
              <Link href="/workshops" className="btn btn-ghost btn-sm">
                {t("beside.book.benches")}
              </Link>
            </div>
          ) : (
            <>
              <Field
                id="write-piece"
                label={t("beside.book.piece")}
                help={t("beside.book.pieceHelp")}
                error={errors.piece}
              >
                <select
                  id="write-piece"
                  className="field"
                  value={piece}
                  onChange={(event) => setPiece(event.target.value)}
                  required
                  aria-invalid={errors.piece ? true : undefined}
                  aria-describedby={`write-piece-${errors.piece ? "error" : "help"}`}
                >
                  <option value="">{t("beside.book.piece")}</option>
                  {book.pieces.map((each) => (
                    <option key={each.id} value={each.id}>
                      {each.title}
                    </option>
                  ))}
                </select>
              </Field>
              {words(t("beside.book.words"), undefined, false)}
            </>
          ))}

        {kind === "payment" && (
          <>
            <p className="text-muted">{t("beside.book.payHelp")}</p>
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,9rem)]">
              <Field id="write-amount" label={t("beside.book.amount")} error={errors.amount}>
                <input
                  id="write-amount"
                  className="field tabular-nums"
                  inputMode="decimal"
                  dir="ltr"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  maxLength={12}
                  autoComplete="off"
                  required
                  aria-invalid={errors.amount ? true : undefined}
                  aria-describedby={errors.amount ? "write-amount-error" : undefined}
                />
              </Field>
              <Field id="write-currency" label={t("beside.book.currency")}>
                <select
                  id="write-currency"
                  className="field"
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value as Currency)}
                >
                  {CURRENCIES.map((each) => (
                    <option key={each} value={each}>
                      {each}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field id="write-day" label={t("beside.book.day")} error={errors.day}>
              <input
                id="write-day"
                type="date"
                className="field max-w-[14rem]"
                value={paidOn}
                min={days.first}
                max={days.last}
                onChange={(event) => setPaidOn(event.target.value)}
                required
                aria-invalid={errors.day ? true : undefined}
                aria-describedby={errors.day ? "write-day-error" : undefined}
              />
            </Field>
            <fieldset>
              <legend className="label">{t("beside.book.payer")}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {(["practitioner", "learner"] as const).map((each) => (
                  <Choice
                    key={each}
                    id={`write-payer-${each}`}
                    name="write-payer"
                    checked={payer === each}
                    onChange={() => setPayer(each)}
                  >
                    {t(`beside.book.payerIs.${each}`)}
                  </Choice>
                ))}
              </div>
            </fieldset>
            {words(t("beside.book.words"), undefined, false)}
          </>
        )}

        <Problem id="write-problem">{failure}</Problem>
        {!(kind === "piece" && book.pieces.length === 0) && (
          <Button type="submit" className="btn btn-env" busy={busy}>
            {t("beside.book.send")}
          </Button>
        )}
      </form>
    </section>
  );
}

/** Either of the two ends it. What was written stays to be read, and the place is free again. */
export function Ending({ id }: { id: string }) {
  const { t } = useT();
  const trouble = useTrouble();
  const toast = useToast();
  const router = useRouter();
  const { asking, ask, close } = useAsking<"end">();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const end = async () => {
    if (busy) return;
    setBusy(true);
    setFailure("");
    try {
      await api.post(`/apprenticeships/requests/${id}/end`);
      toast(t("beside.book.ended"));
      close(true);
      handOver("book-title");
      router.refresh();
    } catch (error) {
      setFailure(trouble(error));
      setBusy(false);
    }
  };

  return (
    <div>
      {asking ? (
        <Confirm
          id="book-end"
          title={t("beside.book.endAsk")}
          body={t("beside.book.endBody")}
          yes={t("beside.book.endYes")}
          no={t("beside.book.endNo")}
          busy={busy}
          onYes={() => void end()}
          onNo={() => close()}
        />
      ) : (
        <button
          type="button"
          id="book-ending"
          className="btn btn-ghost btn-sm"
          onClick={() => ask("end", "book-ending")}
        >
          {t("beside.book.end")}
        </button>
      )}
      <div className="mt-3 empty:hidden">
        <Problem id="book-end-problem">{failure}</Problem>
      </div>
    </div>
  );
}

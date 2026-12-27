"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { CircleHelp, Hammer, Quote, RotateCcw, ThumbsDown, ThumbsUp, TriangleAlert } from "lucide-react";
import { AskSources } from "@/components/AskSources";
import { Marking, QuestionField } from "@/components/learn/QuestionField";
import { QuickCheck } from "@/components/learn/QuickCheck";
import { useToast } from "@/components/Providers";
import { Spinner } from "@/components/ui";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { signInHref } from "@/lib/door";
import { clock, cx } from "@/lib/format";
import {
  blank,
  cited,
  exchanges,
  QUESTION_MAX,
  ready,
  type Answer,
  type Marked,
  type MentorMessage,
  type MentorMode,
  type MentorReply,
  type Question,
} from "@/lib/learn";
import type { Citation } from "@/lib/types";

/** The ways of answering a learner chooses between; a question and a mistake are asked for with a button. */
const WAYS = ["explain", "example", "guide", "source"] as const;
type Way = (typeof WAYS)[number];

const SIGN = { grounded: Quote, related: CircleHelp, not_found: TriangleAlert, refused: TriangleAlert } as const;

const kept = (key: string): string | null => {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
};
const keep = (key: string, value: string | null) => {
  try {
    if (value) sessionStorage.setItem(key, value);
    else sessionStorage.removeItem(key);
  } catch {
    // without storage the conversation simply starts again on the next visit
  }
};

/** An answer as it was written: paragraphs, "• " lines as a list, and a mark wherever it leans on a source. */
function Words({ message }: { message: MentorMessage }) {
  const { t } = useT();
  const line = (text: string) =>
    cited(text, message.citations.length).map((part, i) =>
      typeof part === "number" ? (
        <a
          key={i}
          href={`#${message.id}-s${part}`}
          aria-label={t("learn.mentor.mark", { n: part })}
          className="mx-0.5 inline-grid h-[1.35em] min-w-[1.35em] place-items-center border border-line px-1 align-[0.1em] text-[0.72em] font-semibold no-underline hover:border-fg"
        >
          {part}
        </a>
      ) : (
        <Fragment key={i}>{part}</Fragment>
      ),
    );
  return (
    <div id={`${message.id}-words`} className="space-y-2.5" dir="auto">
      {message.content.split(/\n{2,}/).map((chunk, c) => {
        const lines = chunk
          .split("\n")
          .map((text) => text.trim())
          .filter(Boolean);
        const points = lines.filter((text) => text.startsWith("• "));
        return (
          <Fragment key={c}>
            {lines
              .filter((text) => !text.startsWith("• "))
              .map((text, i) => (
                <p key={i}>{line(text)}</p>
              ))}
            {points.length > 0 && (
              <ul className="list-disc space-y-1 ps-5">
                {points.map((text, i) => (
                  <li key={i}>{line(text.slice(2))}</li>
                ))}
              </ul>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}

/** The passages an answer was made of, each one openable where it was said. */
function Passages({
  message,
  list,
  title,
  here,
  onSeek,
}: {
  message: MentorMessage;
  list: Citation[];
  title: string;
  here: string;
  onSeek?: (seconds: number) => void;
}) {
  const { t } = useT();
  const kind = { lesson: t("ask.kindLesson"), transcript: t("ask.kindTranscript"), craft: t("ask.kindCraft") };
  return (
    <div className="mt-4">
      <p className="text-sm font-semibold">{title}</p>
      <ol className="mt-1.5 divide-y divide-line border-y border-line">
        {list.map((source) => {
          const same = source.href?.split("?")[0] === here;
          return (
            <li
              key={source.n}
              id={`${message.id}-s${source.n}`}
              className="flex scroll-mt-24 gap-2.5 py-3 text-sm target:bg-[color-mix(in_srgb,var(--env-accent2)_14%,transparent)]"
            >
              <span
                className="grid h-5 min-w-5 shrink-0 place-items-center border border-line text-[0.72rem] font-semibold"
                aria-hidden="true"
              >
                {source.n}
              </span>
              <div className="min-w-0">
                <p className="flex flex-wrap gap-x-3 text-muted">
                  <span>{kind[source.kind]}</span>
                  {source.context && <bdi>{source.context}</bdi>}
                  {source.start_seconds != null && <span className="tabular-nums">{clock(source.start_seconds)}</span>}
                </p>
                <p className="font-semibold">
                  <bdi>{source.title}</bdi>
                </p>
                {source.quote && (
                  <p className="mt-0.5" dir="auto">
                    <q>{source.quote.length > 240 ? `${source.quote.slice(0, 240)}…` : source.quote}</q>
                  </p>
                )}
                {same && source.start_seconds != null && onSeek ? (
                  <button
                    type="button"
                    className="link mt-1 text-envtext"
                    onClick={() => onSeek(source.start_seconds!)}
                  >
                    {t("learn.video.jump", { time: clock(source.start_seconds) })}
                  </button>
                ) : same ? (
                  <p className="mt-1 text-xs text-muted">{t("learn.mentor.thisLesson")}</p>
                ) : source.href ? (
                  <Link href={source.href} className="link mt-1 text-envtext">
                    {t("ask.openPassage")}
                  </Link>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** A question the mentor asks back. The server says whether the answer is right; nothing is kept. */
function Practice({ question, labelledBy }: { question: Question; labelledBy: string }) {
  const { t } = useT();
  const toast = useToast();
  const [answer, setAnswer] = useState<Answer>(() => blank(question));
  const [mark, setMark] = useState<Marked | null>(null);
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const check = async () => {
    if (busy) return;
    if (!ready(question, answer)) {
      setMissing(true);
      box.current?.querySelector<HTMLElement>("input, select")?.focus();
      return;
    }
    setBusy(true);
    try {
      setMark(await api.post<Marked>(`/quizzes/questions/${question.id}/check`, { answer }));
    } catch (e) {
      toast(e instanceof ApiError && e.status === 429 ? t("state.tooMany") : t("state.failed"), "warn");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div ref={box} className="mt-3">
      <QuestionField
        question={question}
        labelledBy={labelledBy}
        answer={answer}
        onChange={(value) => {
          setAnswer(value);
          setMark(null);
          setMissing(false);
        }}
        disabled={busy}
      />
      <button type="button" className="btn btn-env btn-sm mt-3" aria-disabled={busy} onClick={() => void check()}>
        {t("learn.mentor.check")}
      </button>
      <div aria-live="polite">
        {missing && <p className="mt-2 text-sm font-semibold text-warn">{t("learn.quiz.incomplete", { n: 1 })}</p>}
        {mark && (
          <div className="mt-4">
            <Marking mark={mark} ordered={question.type === "order"} />
          </div>
        )}
      </div>
      <p className="mt-2 text-xs text-muted">{t("learn.mentor.practiceNote")}</p>
    </div>
  );
}

/** What stopped a question, as the key of the sentence that says it. */
type Trouble = "learn.mentor.tooShort" | "learn.mentor.limit" | "state.signInNeeded" | "state.failed";
type Thread = { id: string; messages: MentorMessage[] };

/** At the mentor's own desk: an earlier conversation to pick up (`id`), or the one in hand to put away (`null`). `n` tells two requests apart. */
export interface MentorPick {
  id: string | null;
  n: number;
}

/**
 * The mentor, beside a lesson or at its own desk. It answers from the approved lessons and recordings and shows
 * the passages it used; every answer says whether a language model worded it or the sources did.
 */
export function Mentor({
  lessonId,
  courseSlug,
  craftSlug,
  back,
  onSeek,
  pick,
  onConversation,
  intro,
  placeholder,
}: {
  /** beside a lesson: that lesson and its course. Left out at the desk, where a question may be about any craft. */
  lessonId?: string;
  courseSlug?: string;
  craftSlug?: string | null;
  /** this page's own address: where to come back after signing in, and how a passage of this page is told apart */
  back: string;
  onSeek?: (seconds: number) => void;
  pick?: MentorPick;
  /** told which conversation is in hand whenever that changes, and again after every answer */
  onConversation?: (id: string | null) => void;
  intro?: string;
  placeholder?: string;
}) {
  const { t } = useT();
  const { user } = useAuth();
  const toast = useToast();
  const [turns, setTurns] = useState<MentorMessage[]>([]);
  const [conversation, setConversation] = useState<string | null>(null);
  const [way, setWay] = useState<Way>("explain");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Trouble | "">("");
  const [opening, setOpening] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const follow = useRef(false);
  const field = useId();
  const signedIn = Boolean(user);
  const store = `athar.mentor.${lessonId ?? "desk"}`;
  const told = useRef(onConversation);
  useEffect(() => {
    told.current = onConversation;
  });
  /** Whatever was asked for last wins: an answer or a conversation that arrives after something newer was asked for is left aside. */
  const latest = useRef(0);

  const open = useCallback(
    (id: string, chosen: boolean) => {
      const mine = ++latest.current;
      if (chosen) setOpening(true);
      api
        .get<Thread>(`/tutor/conversations/${encodeURIComponent(id)}`)
        .then((found) => {
          if (mine !== latest.current) return;
          setConversation(found.id);
          setTurns(found.messages);
          keep(store, found.id);
          told.current?.(found.id);
          if (chosen) log.current?.scrollTo({ top: 0 });
        })
        .catch(() => {
          if (mine !== latest.current) return;
          // one this tab remembered may have been forgotten since: nothing to say. One just chosen that cannot be read is said.
          if (chosen) setProblem("state.failed");
          else keep(store, null);
        })
        .finally(() => {
          if (mine === latest.current) setOpening(false);
        });
    },
    [store],
  );
  const putAway = useCallback(() => {
    latest.current += 1;
    setTurns([]);
    setConversation(null);
    setProblem("");
    setBusy(false);
    setOpening(false);
    keep(store, null);
    told.current?.(null);
  }, [store]);

  // within one tab, the conversation is picked up where it was left
  useEffect(() => {
    if (!signedIn) return;
    const id = kept(store);
    if (id) open(id, false);
  }, [signedIn, store, open]);

  // at the desk, a conversation chosen among the earlier ones takes the place of the one in hand
  useEffect(() => {
    if (!signedIn || !pick) return;
    if (pick.id === null) return putAway();
    setProblem("");
    setBusy(false);
    open(pick.id, true);
  }, [signedIn, pick, open, putAway]);

  // the latest exchange is the first one under the place to ask: its box goes back to the top
  useEffect(() => {
    if (!follow.current) return;
    follow.current = false;
    const said = log.current;
    if (!said) return;
    said.scrollTo({ top: 0 });
    // beside the lesson the panel can still reach below the window: the page comes up just enough to show all of it
    if (getComputedStyle(said).overflowY !== "visible") said.closest("aside")?.scrollIntoView({ block: "nearest" });
  }, [turns, busy]);

  if (!user) {
    return (
      <div>
        <p className="font-semibold">{t("learn.mentor.signIn")}</p>
        <p className="mt-1 text-sm text-muted">{t("learn.mentor.signInBody")}</p>
        <Link href={signInHref(back)} className="btn btn-env btn-sm mt-4">
          {t("nav.signIn")}
        </Link>
        <div className="mt-6 border-t border-line pt-5">
          <AskSources compact craft={craftSlug ?? undefined} placeholder={t("learn.mentor.placeholder")} />
        </div>
      </div>
    );
  }

  const ask = async (mode: MentorMode, question: string) => {
    const mine: MentorMessage = {
      id: `mine-${Date.now()}`,
      role: "user",
      mode,
      content: question,
      citations: [],
      grounding: "",
      engine: "",
      payload: {},
      helpful: null,
      created_at: new Date().toISOString(),
    };
    const asked = ++latest.current;
    setBusy(true);
    setProblem("");
    setTurns((before) => [...before, mine]);
    follow.current = true;
    const send = (thread: string | null) =>
      api.post<MentorReply>("/tutor/ask", {
        question,
        mode,
        lesson_id: lessonId,
        course_slug: courseSlug,
        ...(craftSlug ? { craft_slug: craftSlug } : {}),
        ...(thread ? { conversation_id: thread } : {}),
      });
    try {
      // a conversation deleted elsewhere is not an error: the question opens a new one
      const reply = await send(conversation).catch((e) =>
        conversation && e instanceof ApiError && e.status === 404 ? send(null) : Promise.reject(e),
      );
      if (asked !== latest.current) return; // another conversation was opened meanwhile: the answer stays in its own
      setConversation(reply.conversation_id);
      keep(store, reply.conversation_id);
      follow.current = true;
      setTurns((before) => [...before, reply.message]);
      if (question) setText("");
      told.current?.(reply.conversation_id);
    } catch (e) {
      if (asked !== latest.current) return;
      const status = e instanceof ApiError ? e.status : 0;
      setTurns((before) => before.filter((turn) => turn.id !== mine.id));
      setProblem(
        status === 422
          ? "learn.mentor.tooShort"
          : status === 429
            ? "learn.mentor.limit"
            : status === 401
              ? "state.signInNeeded"
              : "state.failed",
      );
    } finally {
      if (asked === latest.current) setBusy(false);
    }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy || opening) return;
    if (text.trim().length < 3) {
      setProblem("learn.mentor.tooShort");
      box.current?.focus();
      return;
    }
    void ask(way, text.trim());
  };
  const enter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) submit(event);
  };
  const rate = async (id: string, helpful: boolean) => {
    const before = turns.find((turn) => turn.id === id)?.helpful ?? null;
    const mark = (value: boolean | null) =>
      setTurns((all) => all.map((turn) => (turn.id === id ? { ...turn, helpful: value } : turn)));
    mark(helpful);
    try {
      await api.post(`/tutor/messages/${id}/feedback`, { helpful });
    } catch {
      mark(before);
      toast(t("state.failed"), "warn");
    }
  };

  const answered = (turn: MentorMessage) => {
    const Sign = SIGN[turn.grounding as keyof typeof SIGN];
    const question = turn.payload.question;
    const leans = turn.grounding === "grounded" || turn.grounding === "related";
    return (
      <div key={turn.id} data-answer className="text-ui">
        {Sign && (
          <p className="mb-1.5 flex items-center gap-1.5 text-sm text-muted">
            <Sign size={14} aria-hidden="true" className="shrink-0" />
            {t(`learn.mentor.grounding.${turn.grounding as keyof typeof SIGN}`)}
          </p>
        )}
        <Words message={turn} />
        {question && typeof question === "object" && <Practice question={question} labelledBy={`${turn.id}-words`} />}
        {turn.payload.check && (
          <div className="mt-3">
            <QuickCheck check={turn.payload.check} />
          </div>
        )}
        {turn.citations.length > 0 && (
          <Passages
            message={turn}
            list={turn.citations}
            title={t("learn.mentor.passages")}
            here={back}
            onSeek={onSeek}
          />
        )}
        {turn.payload.near && turn.payload.near.length > 0 && (
          <Passages
            message={turn}
            list={turn.payload.near}
            title={t("learn.mentor.near")}
            here={back}
            onSeek={onSeek}
          />
        )}
        {turn.payload.workshop && (
          <Link
            href={`/workshops/${turn.payload.workshop.slug}?challenge=${encodeURIComponent(turn.payload.workshop.challenge)}`}
            className="mt-3 flex items-start gap-2.5 border border-line p-2.5 text-sm hover:border-fg"
          >
            <Hammer size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-envtext" />
            <span>
              <span className="block text-xs text-muted">{t("learn.block.bench")}</span>
              <span className="font-semibold">{turn.payload.workshop.body}</span>
            </span>
          </Link>
        )}
        {turn.payload.href && (
          <Link href={turn.payload.href} className="btn btn-ghost btn-sm mt-3">
            <Hammer size={15} aria-hidden="true" />
            {t("learn.mentor.backToBench")}
          </Link>
        )}
        {leans && (
          <p className="mt-3 text-xs text-muted">
            {turn.engine === "quotes" || !turn.engine
              ? t("learn.mentor.quotes")
              : t("learn.mentor.model", { name: turn.engine })}
          </p>
        )}
        <div className="mt-2 flex items-center gap-2 text-xs text-muted">
          {turn.helpful == null ? t("learn.mentor.helpful") : t("learn.mentor.thanks")}
          <button
            type="button"
            className={cx(
              "grid h-7 w-7 place-items-center border",
              turn.helpful === true ? "border-fg text-fg" : "border-transparent hover:border-line",
            )}
            aria-label={t("action.yes")}
            aria-pressed={turn.helpful === true}
            onClick={() => void rate(turn.id, true)}
          >
            <ThumbsUp size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={cx(
              "grid h-7 w-7 place-items-center border",
              turn.helpful === false ? "border-fg text-fg" : "border-transparent hover:border-line",
            )}
            aria-label={t("action.no")}
            aria-pressed={turn.helpful === false}
            onClick={() => void rate(turn.id, false)}
          >
            <ThumbsDown size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* the place to ask comes first: it is in sight wherever the page stands, and the answer appears right under it */}
      <form onSubmit={submit} className="shrink-0">
        <label className="sr-only" htmlFor={field}>
          {placeholder ?? t("learn.mentor.placeholder")}
        </label>
        <textarea
          ref={box}
          id={field}
          className="field"
          style={{ resize: "none", minHeight: "4.75rem" }}
          rows={2}
          maxLength={QUESTION_MAX}
          value={text}
          placeholder={placeholder ?? t("learn.mentor.placeholder")}
          aria-invalid={problem === "learn.mentor.tooShort" || undefined}
          aria-describedby={`${field}-problem`}
          onChange={(e) => {
            setText(e.target.value);
            setProblem("");
          }}
          onKeyDown={enter}
        />
        <p id={`${field}-problem`} role="alert" className={cx("mt-1.5 text-sm text-warn", !problem && "hidden")}>
          {problem && t(problem)}
        </p>
        <fieldset className="mt-2">
          <legend className="sr-only">{t("learn.mentor.mode")}</legend>
          <div className="flex flex-wrap gap-1.5">
            {WAYS.map((name) => (
              <button
                key={name}
                type="button"
                className={cx("chip", way === name && "chip-on")}
                aria-pressed={way === name}
                onClick={() => setWay(name)}
              >
                {t(`learn.mentor.modes.${name}`)}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm">
          <button className="btn btn-env btn-sm" aria-disabled={busy || opening}>
            {t("learn.mentor.send")}
          </button>
          <button
            type="button"
            className="link text-envtext"
            aria-disabled={busy || opening}
            onClick={() => !busy && !opening && void ask("quiz", "")}
          >
            {t("learn.mentor.quizMe")}
          </button>
          <button
            type="button"
            className="link text-envtext"
            aria-disabled={busy || opening}
            onClick={() => !busy && !opening && void ask("mistake", "")}
          >
            {t("learn.mentor.mistake")}
          </button>
          {turns.length > 0 && (
            <button type="button" className="link link-quiet gap-1.5 text-muted hover:text-fg" onClick={putAway}>
              <RotateCcw size={13} aria-hidden="true" />
              {t("learn.mentor.fresh")}
            </button>
          )}
        </div>
      </form>

      <div
        ref={log}
        className={cx(
          "mt-4 min-h-0 flex-1 space-y-7 border-t border-line pt-4 transition-opacity lg:overflow-y-auto lg:pe-1",
          opening && "opacity-50",
        )}
        role="log"
        aria-label={t("learn.mentor.conversation")}
        aria-live="polite"
        aria-busy={opening || undefined}
      >
        {turns.length === 0 && <p className="text-sm text-muted">{intro ?? t("learn.mentor.intro")}</p>}
        {exchanges(turns).map((exchange, i) => (
          <div key={exchange.id} className="space-y-3">
            {exchange.asked && (
              <p className="display text-lg [overflow-wrap:anywhere]" dir="auto">
                <span className="sr-only">{t("learn.mentor.you")}: </span>
                {exchange.asked.content ||
                  t(exchange.asked.mode === "mistake" ? "learn.mentor.mistake" : "learn.mentor.quizMe")}
              </p>
            )}
            {i === 0 && busy && <Spinner label={t("learn.mentor.thinking")} />}
            {exchange.answers.map(answered)}
          </div>
        ))}
      </div>
    </div>
  );
}

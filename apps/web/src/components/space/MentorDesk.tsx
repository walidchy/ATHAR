"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { AskInRow, handOver, useAsking } from "@/components/form";
import { Mentor, type MentorControl } from "@/components/learn/Mentor";
import { useToast } from "@/components/Providers";
import { envVars } from "@/components/ui";
import { useT } from "@/i18n/client";
import { api } from "@/lib/api";
import { apart, cx, formatDate } from "@/lib/format";
import { useServed } from "@/lib/fresh";
import type { Talk } from "@/lib/space";
import type { Environment } from "@/lib/types";

export interface DeskCraft {
  slug: string;
  name: string;
  env: Environment;
}

/** How many earlier conversations are listed before the rest is asked for. */
const SHOWN = 6;

/**
 * The mentor's own desk: one conversation in hand, about every craft or about one read first,
 * and the earlier conversations beside it, to pick up again or to forget.
 */
export function MentorDesk({
  initial,
  crafts,
  first = "",
  engine,
}: {
  /** the learner's earlier conversations; null when the list could not be read */
  initial: Talk[] | null;
  crafts: DeskCraft[];
  /** the craft the learner comes from, read first from the start */
  first?: string;
  /** how answers are worded for this learner on this install */
  engine: "model" | "declined" | "quotes";
}) {
  const { t, locale } = useT();
  const toast = useToast();
  const [talks, setTalks] = useServed(initial);
  const [inHand, setInHand] = useState<string | null>(null);
  const [craft, setCraft] = useState(first);
  const { asking, ask, close } = useAsking<string>();
  const [busy, setBusy] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const mentor = useRef<MentorControl>(null);
  const chosen = crafts.find((c) => c.slug === craft);

  const reload = useCallback(async () => {
    try {
      setTalks(await api.get<Talk[]>("/tutor/conversations"));
    } catch {
      // the list stays as it was: the conversation itself still works
    }
  }, [setTalks]);
  const onConversation = useCallback(
    (id: string | null) => {
      setInHand(id);
      if (id) void reload(); // a new one appears, and the one just spoken in comes first
    },
    [reload],
  );
  const forget = async (talk: Talk) => {
    setBusy(talk.id);
    try {
      await api.del(`/tutor/conversations/${talk.id}`);
      handOver("talk-rows"); // the row goes: the keyboard stays where it was, in the list or in what replaces it
      setTalks((rows) => rows?.filter((row) => row.id !== talk.id) ?? rows);
      close(true);
      if (inHand === talk.id) mentor.current?.putAway(); // the one in hand is gone: the desk is cleared
      toast(t("space.mentor.forgotten"));
    } catch {
      toast(t("state.failed"), "warn");
      close();
    } finally {
      setBusy(null);
    }
  };
  /** What a conversation is called: its first question, or how it began when nothing was typed. */
  const name = (talk: Talk) =>
    talk.began === "quiz"
      ? t("space.mentor.beganQuiz")
      : talk.began === "mistake"
        ? t("space.mentor.beganMistake")
        : talk.title;
  const rows = talks ?? [];
  const shown = all ? rows : rows.slice(0, SHOWN);

  return (
    <div className="grid gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
      {/* with a craft chosen the desk takes that craft's colours; the element stays the same one, so the conversation in hand is kept */}
      <div className={cx("min-w-0", chosen && "env")} style={chosen ? envVars(chosen.env) : undefined}>
        {crafts.length > 0 && (
          <div className="max-w-[26rem]">
            <label className="label" htmlFor="mentor-craft">
              {t("space.mentor.scope")}
            </label>
            <select
              id="mentor-craft"
              className="field"
              value={craft}
              onChange={(e) => setCraft(e.target.value)}
              aria-describedby="mentor-craft-help"
            >
              <option value="">{t("space.mentor.everywhere")}</option>
              {crafts.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
            <p id="mentor-craft-help" className="mt-1.5 text-sm text-muted">
              {t("space.mentor.scopeHelp")}
            </p>
          </div>
        )}
        <div className={cx(crafts.length > 0 && "mt-7")}>
          <Mentor
            back="/tutor"
            craftSlug={craft || null}
            control={mentor}
            onConversation={onConversation}
            intro={t("space.mentor.intro")}
            placeholder={t("space.mentor.placeholder")}
          />
        </div>
      </div>

      <aside className="min-w-0 space-y-10">
        <section aria-labelledby="earlier-title">
          <h2 id="earlier-title" className="text-2xl">
            {t("space.mentor.earlier")}
          </h2>
          {talks === null ? (
            <p className="mt-3 text-ui text-muted">{t("space.mentor.unread")}</p>
          ) : rows.length === 0 ? (
            <p id="talk-rows" tabIndex={-1} className="mt-3 text-ui text-muted outline-none">
              {t("space.mentor.none")}
            </p>
          ) : (
            <>
              <p className="mt-2 text-ui text-muted">{t("space.mentor.earlierNote")}</p>
              <ul id="talk-rows" tabIndex={-1} className="mt-4 divide-y divide-line border-y border-line outline-none">
                {shown.map((talk) => {
                  const here = inHand === talk.id;
                  return (
                    <li key={talk.id} className="py-3.5">
                      <button
                        type="button"
                        onClick={() => mentor.current?.open(talk.id)}
                        aria-current={here ? "true" : undefined}
                        className={cx("link-name block w-full text-start", here ? "font-semibold" : "font-medium")}
                      >
                        {/* a question is whatever was typed, in any script: it keeps its own direction and its place in the row */}
                        <span className="line-clamp-2 [overflow-wrap:anywhere]">
                          <bdi>{name(talk)}</bdi>
                        </span>
                      </button>
                      {talk.lesson && (
                        <p className="mt-1 text-sm text-muted">
                          {t("space.mentor.beside")}{" "}
                          <Link href={talk.lesson.href} className="link-text">
                            <bdi>{talk.lesson.title}</bdi>
                          </Link>
                        </p>
                      )}
                      {asking === talk.id ? (
                        <div className="mt-2.5">
                          <AskInRow
                            question={t("space.mentor.forgetAsk", { title: apart(name(talk)) })}
                            yes={t("space.mentor.forget")}
                            busy={busy === talk.id}
                            onYes={() => void forget(talk)}
                            onNo={() => close()}
                          />
                        </div>
                      ) : (
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-muted">
                          <span>{formatDate(talk.updated_at, locale)}</span>
                          {here && <span className="font-semibold text-fg">{t("space.mentor.inHand")}</span>}
                          <button
                            type="button"
                            id={`forget-${talk.id}`}
                            className="link ms-auto text-warn"
                            onClick={() => ask(talk.id, `forget-${talk.id}`)}
                          >
                            {t("space.mentor.forget")}
                          </button>
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
              {rows.length > SHOWN && (
                <button type="button" className="link mt-3 text-sm" aria-expanded={all} onClick={() => setAll(!all)}>
                  {all ? t("action.less") : `${t("action.more")} (${rows.length - SHOWN})`}
                </button>
              )}
            </>
          )}
        </section>

        <section aria-labelledby="how-title">
          <h2 id="how-title" className="text-2xl">
            {t("space.mentor.how.title")}
          </h2>
          <div className="mt-3 space-y-3 text-ui text-muted">
            <p>{t("space.mentor.how.sources")}</p>
            <p>
              {t(`space.mentor.how.${engine}`)}
              {engine !== "quotes" && (
                <>
                  {" "}
                  <Link href="/profile#models" className="link-text font-semibold text-fg">
                    {t("space.mentor.how.change")}
                  </Link>
                </>
              )}
            </p>
            <p>{t("space.mentor.how.limit")}</p>
          </div>
        </section>
      </aside>
    </div>
  );
}

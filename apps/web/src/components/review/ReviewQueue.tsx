"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, TriangleAlert } from "lucide-react";
import { GestureCard } from "@/components/review/GestureCard";
import { NominationCard, type Settled } from "@/components/review/NominationCard";
import { OpeningCard } from "@/components/review/OpeningCard";
import { ReportCard } from "@/components/review/ReportCard";
import { StatusMark } from "@/components/review/StatusMark";
import { useToast } from "@/components/Providers";
import { useT } from "@/i18n/client";
import { useApi } from "@/lib/api";
import { placeHref, type OwnPlace } from "@/lib/beside";
import { apart, cx, formatDate, number } from "@/lib/format";
import { benchHref, type GivenGesture } from "@/lib/give";
import { blockers, type LessonCard, type Queue } from "@/lib/review";

/**
 * What waits for a reviewer: lessons to read, crafts, gestures and places to let in, reports to settle, and the way
 * back to what was decided. A row of links at the top says how many wait in each list, and leads there.
 */
export function ReviewQueue({ initial }: { initial: Queue }) {
  const { t, locale } = useT();
  const toast = useToast();
  const { data, reload } = useApi<Queue>("/review/queue", initial);
  const queue = data ?? initial;
  /** the crafts put on the wall since the page opened: each keeps the way to its new page */
  const [added, setAdded] = useState<Settled[]>([]);
  /** the gestures let in since the page opened: each keeps the way to its bench */
  const [opened, setOpened] = useState<GivenGesture[]>([]);
  /** the places put on the list since the page opened: each keeps the way to its page */
  const [listed, setListed] = useState<OwnPlace[]>([]);

  const settled = (done: Settled) => {
    if (done.slug) setAdded((list) => [...list, done]);
    toast(t(done.slug ? "review.crafts.accepted" : "review.crafts.declined", { name: apart(done.name) }));
    void reload();
    // the card that held the keyboard is gone: the heading of its list takes it
    document.getElementById("crafts-title")?.focus();
  };

  const answered = (done: GivenGesture) => {
    if (done.exercise) setOpened((list) => [...list, done]);
    toast(t(done.exercise ? "review.gestures.accepted" : "review.gestures.declined", { title: apart(done.title) }));
    void reload();
    document.getElementById("gestures-title")?.focus();
  };

  const placed = (done: OwnPlace) => {
    const on = done.status === "approved";
    if (on) setListed((list) => [...list, done]);
    toast(t(on ? "review.places.accepted" : "review.places.declined", { name: apart(done.maker) }));
    void reload();
    document.getElementById("places-title")?.focus();
  };

  const meta = (lesson: LessonCard) => (
    <>
      <span>{lesson.craft}</span>
      {lesson.contributor && <span>{t("review.by", { name: apart(lesson.contributor) })}</span>}
      <span>{t(`review.kind.${lesson.kind ?? "none"}`)}</span>
    </>
  );

  // each leads to the heading of its list, which takes the keyboard as it does after a decision
  const lists = [
    { to: "waiting-title", name: t("review.jump.lessons"), n: queue.courses.length },
    { to: "crafts-title", name: t("review.jump.crafts"), n: queue.nominations.length },
    { to: "gestures-title", name: t("review.jump.gestures"), n: queue.gestures.length },
    { to: "places-title", name: t("review.jump.places"), n: queue.openings.length },
    { to: "reports-title", name: t("review.jump.reports"), n: queue.reports.length },
  ];

  return (
    <>
      <nav aria-label={t("review.jump.label")} className="mt-8">
        <ul className="flex flex-wrap gap-x-7 gap-y-3">
          {lists.map((list) => (
            <li key={list.to}>
              <a href={`#${list.to}`} className="group inline-flex items-center gap-2">
                <span
                  className={cx("underline-offset-4 group-hover:underline", list.n ? "font-semibold" : "text-muted")}
                >
                  {list.name}
                </span>{" "}
                <span className={cx("chip tabular-nums", list.n ? "chip-on" : "text-muted")}>
                  {number(list.n, locale)}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <section aria-labelledby="waiting-title" className="pt-10">
        <h2 id="waiting-title" tabIndex={-1} className="text-2xl">
          {t("review.waiting.title")}
        </h2>
        {queue.courses.length === 0 ? (
          <p className="mt-5 text-muted">
            {t("review.waiting.empty")} {t("review.waiting.emptyBody")}
          </p>
        ) : (
          <>
            <p className="mt-2 text-muted">{t("review.waiting.count", { n: queue.courses.length })}</p>
            <ul className="mt-5 divide-y divide-line border-y border-line">
              {queue.courses.map((lesson) => {
                const stops = blockers(lesson).length;
                return (
                  <li key={lesson.id} className="py-5">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                      <h3 className="min-w-0 text-xl">
                        <Link href={`/review/${lesson.id}`} className="link-name">
                          <bdi>{lesson.title}</bdi>
                        </Link>
                      </h3>
                      <span
                        className="chip"
                        style={{
                          borderColor: `var(--${stops ? "warn" : "ok"})`,
                          color: `var(--${stops ? "warn" : "ok"})`,
                        }}
                      >
                        {stops ? (
                          <TriangleAlert size={13} aria-hidden="true" />
                        ) : (
                          <Check size={13} aria-hidden="true" />
                        )}
                        {stops ? t("review.waiting.checksFail", { n: stops }) : t("review.waiting.checksPass")}
                      </span>
                    </div>
                    <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                      {meta(lesson)}
                      <span>{t("review.since", { date: formatDate(lesson.updated_at, locale) })}</span>
                    </p>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <section aria-labelledby="crafts-title" id="crafts" className="mt-12 border-t border-line pt-10">
        <h2 id="crafts-title" tabIndex={-1} className="text-2xl">
          {t("review.crafts.title")}
        </h2>
        <p className="mt-2 max-w-[68ch] text-muted">{t("review.crafts.lead")}</p>
        <ul className="mt-4 space-y-1 empty:hidden">
          {added.map((done) => (
            <li key={done.id}>
              {t("review.crafts.accepted", { name: apart(done.name) })}{" "}
              <Link href={`/crafts/${done.slug}`} className="link-text font-semibold">
                {t("review.crafts.see")}
              </Link>
            </li>
          ))}
        </ul>
        {queue.nominations.length === 0 ? (
          <p className="mt-5 text-muted">{t("review.crafts.empty")}</p>
        ) : (
          <ul className="mt-6 space-y-4">
            {queue.nominations.map((nomination) => (
              <NominationCard
                key={nomination.id}
                nomination={nomination}
                families={queue.families}
                onSettled={settled}
                onGone={() => {
                  toast(t("review.crafts.gone"), "warn");
                  void reload();
                  document.getElementById("crafts-title")?.focus();
                }}
              />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="gestures-title" id="gestures" className="mt-12 border-t border-line pt-10">
        <h2 id="gestures-title" tabIndex={-1} className="text-2xl">
          {t("review.gestures.title")}
        </h2>
        <p className="mt-2 max-w-[68ch] text-muted">{t("review.gestures.lead")}</p>
        <ul className="mt-4 space-y-1 empty:hidden">
          {opened.map((done) => (
            <li key={done.id}>
              {t("review.gestures.accepted", { title: apart(done.title) })}{" "}
              <Link href={benchHref(done)} className="link-text font-semibold">
                {t("review.gestures.see")}
              </Link>
            </li>
          ))}
        </ul>
        {queue.gestures.length === 0 ? (
          <p className="mt-5 text-muted">{t("review.gestures.empty")}</p>
        ) : (
          <ul className="mt-6 space-y-4">
            {queue.gestures.map((gesture) => (
              <GestureCard
                key={gesture.id}
                gesture={gesture}
                onSettled={answered}
                onGone={() => {
                  toast(t("review.gestures.gone"), "warn");
                  void reload();
                  document.getElementById("gestures-title")?.focus();
                }}
              />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="places-title" id="places" className="mt-12 border-t border-line pt-10">
        <h2 id="places-title" tabIndex={-1} className="text-2xl">
          {t("review.places.title")}
        </h2>
        <p className="mt-2 max-w-[68ch] text-muted">{t("review.places.lead")}</p>
        <ul className="mt-4 space-y-1 empty:hidden">
          {listed.map((done) => (
            <li key={done.id}>
              {t("review.places.accepted", { name: apart(done.maker) })}{" "}
              <Link href={placeHref(done.id)} className="link-text font-semibold">
                {t("review.places.see")}
              </Link>
            </li>
          ))}
        </ul>
        {queue.openings.length === 0 ? (
          <p className="mt-5 text-muted">{t("review.places.empty")}</p>
        ) : (
          <ul className="mt-6 space-y-4">
            {queue.openings.map((place) => (
              <OpeningCard
                key={place.id}
                place={place}
                onSettled={placed}
                onGone={() => {
                  toast(t("review.places.gone"), "warn");
                  void reload();
                  document.getElementById("places-title")?.focus();
                }}
              />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="reports-title" id="reports" className="mt-12 border-t border-line pt-10">
        <h2 id="reports-title" tabIndex={-1} className="text-2xl">
          {t("review.reports.title")}
        </h2>
        <p className="mt-2 max-w-[68ch] text-muted">{t("review.reports.lead")}</p>
        {queue.reports.length === 0 ? (
          <p className="mt-5 text-muted">{t("review.reports.empty")}</p>
        ) : (
          <ul className="mt-6 space-y-4">
            {queue.reports.map((report) => (
              <ReportCard
                key={report.id}
                report={report}
                onSettled={(place, upheld) => {
                  toast(
                    upheld ? t("review.reports.upheld", { name: apart(place.maker) }) : t("review.reports.dismissed"),
                  );
                  void reload();
                  document.getElementById("reports-title")?.focus();
                }}
                onGone={() => {
                  toast(t("review.reports.gone"), "warn");
                  void reload();
                  document.getElementById("reports-title")?.focus();
                }}
              />
            ))}
          </ul>
        )}
      </section>

      {queue.decided.length > 0 && (
        <section aria-labelledby="decided-title" className="mt-12 border-t border-line pt-10">
          <h2 id="decided-title" className="text-2xl">
            {t("review.decided.title")}
          </h2>
          <p className="mt-2 max-w-[68ch] text-muted">{t("review.decided.lead")}</p>
          <ul className="mt-5 divide-y divide-line border-y border-line">
            {queue.decided.map((lesson) => (
              <li key={lesson.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 py-4">
                <div className="min-w-0">
                  <h3 className="text-lg">
                    <Link href={`/review/${lesson.id}`} className="link-name">
                      <bdi>{lesson.title}</bdi>
                    </Link>
                  </h3>
                  <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                    {meta(lesson)}
                    <span>
                      {t(`review.decided.${lesson.decision}`, { date: formatDate(lesson.decided_at, locale) })}
                    </span>
                  </p>
                </div>
                <StatusMark status={lesson.status} version={lesson.version} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

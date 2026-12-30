"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Film, Mic, ScrollText } from "lucide-react";
import { StandingMark } from "@/components/record/StandingMark";
import { Empty, Meter } from "@/components/ui";
import { useT } from "@/i18n/client";
import { useApi } from "@/lib/api";
import { isMoving, standingOf, type RecordingSummary } from "@/lib/contribute";
import { apart, clock, formatDate } from "@/lib/format";

const KIND = { video: Film, audio: Mic, transcript: ScrollText } as const;
/** how often the list asks the server again while something is being prepared */
const EVERY = 3000;

/** Everything a person sent, newest first, with where each recording stands and whose turn it is. */
export function RecordingList({ initial }: { initial: RecordingSummary[] }) {
  const { t, locale } = useT();
  const { data, reload } = useApi<RecordingSummary[]>("/contributions", initial);
  const recordings = data ?? initial;
  const moving = recordings.some((recording) => isMoving(standingOf(recording)));

  useEffect(() => {
    if (!moving) return;
    const timer = window.setInterval(() => {
      // a tab nobody looks at has no reason to ask
      if (document.visibilityState === "visible") void reload();
    }, EVERY);
    return () => window.clearInterval(timer);
  }, [moving, reload]);

  if (recordings.length === 0)
    return (
      <Empty
        title={t("record.list.empty")}
        body={t("record.list.emptyBody")}
        action={
          <Link href="/studio/new" className="btn btn-env">
            {t("record.list.create")}
          </Link>
        }
      />
    );

  return (
    <ul aria-label={t("record.list.region")} className="divide-y divide-line border-y border-line">
      {recordings.map((recording) => {
        const standing = standingOf(recording);
        const Kind = KIND[recording.kind] ?? Film;
        return (
          <li
            key={recording.id}
            className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-4 py-5 sm:grid-cols-[8rem_minmax(0,1fr)]"
          >
            <div className="grid aspect-[16/10] place-items-center overflow-hidden bg-raise text-muted">
              {recording.poster ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={recording.poster} alt="" className="h-full w-full object-cover" loading="lazy" />
              ) : (
                <Kind size={26} aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                <h2 className="min-w-0 text-xl">
                  <Link href={`/studio/${recording.id}`} className="link-name">
                    <bdi>{recording.title}</bdi>
                  </Link>
                </h2>
                <StandingMark standing={standing} label={t(`record.standing.${standing}`)} />
              </div>
              <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-muted">
                <span>{t("record.list.by", { name: apart(recording.creator) })}</span>
                <span>
                  {t(`record.kind.${recording.kind}`)}
                  {recording.duration_seconds > 0 && (
                    <>
                      {" "}
                      <span className="tabular-nums" dir="ltr">
                        {clock(recording.duration_seconds)}
                      </span>
                    </>
                  )}
                </span>
                <span>{t("record.list.sent", { date: formatDate(recording.created_at, locale) })}</span>
              </p>
              <p className="mt-2 max-w-[62ch]">{t(`record.next.${standing}`)}</p>
              {standing === "working" && recording.job && (
                <div className="mt-3 max-w-sm">
                  <Meter
                    value={recording.job.progress}
                    label={t("record.list.progress", { n: recording.job.progress })}
                  />
                  <p className="mt-1.5 text-sm text-muted">
                    {t("record.list.progress", { n: recording.job.progress })}
                  </p>
                </div>
              )}
              {recording.is_sample && (
                <p className="mt-2 flex items-baseline gap-2.5 text-sm text-muted max-[18rem]:flex-wrap">
                  <span className="chip shrink-0">{t("record.list.sample")}</span>
                  <span>{t("record.list.sampleHelp")}</span>
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

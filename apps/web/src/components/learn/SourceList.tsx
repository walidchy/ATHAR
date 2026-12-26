"use client";

import { ExternalLink, FileText, Film, Mic, TriangleAlert } from "lucide-react";
import { useT } from "@/i18n/client";
import { clock, cx } from "@/lib/format";
import { webLink, type LessonCitation } from "@/lib/learn";
import type { SourceCard } from "@/lib/types";

const ICON = { document: FileText, transcript: FileText, video: Film, youtube: Film, audio: Mic } as const;

/**
 * What a course or a lesson rests on: who made it, under which licence, what ATHAR was
 * allowed to do with it, and what it was used for. A sample is always named as one.
 */
export function SourceList({ sources, dense = false }: { sources: (SourceCard | LessonCitation)[]; dense?: boolean }) {
  const { t, tx } = useT();
  if (sources.length === 0) return <p className="text-sm text-muted">{t("learn.source.none")}</p>;
  return (
    <ul className={cx("grid gap-3", !dense && "md:grid-cols-2")}>
      {sources.map((source) => {
        const Icon = ICON[source.kind as keyof typeof ICON] ?? FileText;
        const href = webLink(source.url);
        const rights = tx(`learn.source.rights.${source.rights_status}`, "");
        const note = "note" in source ? source.note : "";
        const start = "start_seconds" in source ? source.start_seconds : null;
        return (
          <li key={source.id} className={cx("panel flex gap-3", dense ? "p-3.5" : "p-4")}>
            <Icon size={18} aria-hidden="true" className="mt-1 shrink-0 text-[var(--env-text)]" />
            <div className="min-w-0 flex-1">
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-muted">
                {tx(`learn.source.kind.${source.kind}`, source.kind)}
              </p>
              <p className="mt-0.5 font-semibold [overflow-wrap:anywhere]">
                {href ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-[var(--line)] underline-offset-4 hover:decoration-[var(--env-accent)]"
                  >
                    <bdi>{source.title}</bdi>
                    <ExternalLink size={13} aria-hidden="true" className="ms-1.5 inline align-baseline" />
                    <span className="sr-only"> ({t("learn.source.newTab")})</span>
                  </a>
                ) : (
                  <bdi>{source.title}</bdi>
                )}
              </p>
              <p className="mt-0.5 text-sm text-muted">
                {source.creator && <bdi>{source.creator}</bdi>}
                {source.creator && source.license ? " · " : ""}
                {source.license && (
                  <>
                    <span className="sr-only">{t("learn.source.licence")}: </span>
                    <bdi>{source.license}</bdi>
                  </>
                )}
              </p>
              {rights && <p className="mt-1.5 text-sm">{rights}</p>}
              {note && (
                <p className="mt-1.5 text-sm">
                  <span className="text-muted">{t("learn.source.used")}: </span>
                  {note}
                  {start != null && (
                    <span className="text-muted"> ({t("learn.source.at", { time: clock(start) })})</span>
                  )}
                </p>
              )}
              {source.is_fixture && (
                <p className="mt-2 flex gap-2 border-s-2 border-[var(--warn)] ps-2.5 text-sm">
                  <TriangleAlert size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
                  {t("learn.source.fixture")}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

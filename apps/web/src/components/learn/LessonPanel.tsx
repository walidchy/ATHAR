"use client";

import { useState, type KeyboardEvent, type RefObject } from "react";
import { Library, MessageCircle, NotebookPen } from "lucide-react";
import { Mentor } from "@/components/learn/Mentor";
import { LessonNotes } from "@/components/learn/Notes";
import { SourceList } from "@/components/learn/SourceList";
import type { PlayerControl } from "@/components/learn/VideoPlayer";
import { useT } from "@/i18n/client";
import { cx } from "@/lib/format";
import type { LessonPage } from "@/lib/learn";

const TABS = [
  ["mentor", MessageCircle],
  ["notes", NotebookPen],
  ["sources", Library],
] as const;
type Tab = (typeof TABS)[number][0];

/** Beside the lesson: the mentor to ask, the learner's own notes, and what the lesson rests on. */
export function LessonPanel({
  lesson,
  back,
  control,
  onSeek,
}: {
  lesson: LessonPage;
  back: string;
  control: RefObject<PlayerControl | null>;
  /** given when the lesson's recording can be played here */
  onSeek?: (seconds: number) => void;
}) {
  const { t } = useT();
  const [tab, setTab] = useState<Tab>("mentor");
  const label = {
    mentor: t("learn.lesson.mentor"),
    notes: t("learn.lesson.notes"),
    sources: t("learn.lesson.sources"),
  };
  const sources =
    lesson.video && !lesson.citations.some((source) => source.id === lesson.video!.source.id)
      ? [lesson.video.source, ...lesson.citations]
      : lesson.citations;
  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = TABS.findIndex(([name]) => name === tab);
    const step = document.documentElement.dir === "rtl" ? -1 : 1;
    const to = { ArrowRight: at + step, ArrowLeft: at - step, Home: 0, End: TABS.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const next = TABS[(to + TABS.length) % TABS.length][0];
    setTab(next);
    document.getElementById(`lesson-tab-${next}`)?.focus();
  };
  return (
    <aside
      id="lesson-panel"
      aria-label={t("learn.lesson.panel")}
      className="panel scroll-mt-20 lg:sticky lg:top-[5.25rem] lg:flex lg:max-h-[calc(100dvh-6.5rem)] lg:flex-col lg:self-start"
    >
      <div role="tablist" aria-label={t("learn.lesson.panel")} className="tabs shrink-0 px-1.5" onKeyDown={keys}>
        {TABS.map(([name, Icon]) => (
          <button
            key={name}
            type="button"
            role="tab"
            id={`lesson-tab-${name}`}
            aria-selected={tab === name}
            aria-controls={`lesson-pane-${name}`}
            tabIndex={tab === name ? 0 : -1}
            onClick={() => setTab(name)}
            className="tab inline-flex items-center gap-1.5"
          >
            <Icon size={15} aria-hidden="true" />
            {label[name]}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id="lesson-pane-mentor"
        aria-labelledby="lesson-tab-mentor"
        hidden={tab !== "mentor"}
        className={cx("min-h-0 flex-1 flex-col p-4", tab === "mentor" && "flex")}
      >
        <Mentor
          lessonId={lesson.id}
          courseSlug={lesson.course.slug}
          craftSlug={lesson.course.craft?.slug}
          back={back}
          onSeek={onSeek}
        />
      </div>
      <div
        role="tabpanel"
        id="lesson-pane-notes"
        aria-labelledby="lesson-tab-notes"
        hidden={tab !== "notes"}
        className="min-h-0 flex-1 p-4 lg:overflow-y-auto"
      >
        <LessonNotes
          lessonId={lesson.id}
          back={back}
          now={onSeek ? () => control.current?.now() ?? 0 : undefined}
          onSeek={onSeek}
        />
      </div>
      <div
        role="tabpanel"
        id="lesson-pane-sources"
        aria-labelledby="lesson-tab-sources"
        hidden={tab !== "sources"}
        className="min-h-0 flex-1 p-4 lg:overflow-y-auto"
      >
        <p className="mb-4 text-sm text-muted">{t("learn.source.intro")}</p>
        <SourceList sources={sources} dense />
      </div>
    </aside>
  );
}

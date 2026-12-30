"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { Problem } from "@/components/form";
import { Blocks } from "@/components/learn/Blocks";
import { TongueScope } from "@/components/learn/tongue";
import type { PlayerControl } from "@/components/learn/VideoPlayer";
import { useToast } from "@/components/Providers";
import { BenchPlayer } from "@/components/record/BenchPlayer";
import { QuestionList } from "@/components/record/QuestionList";
import { RightsPanel } from "@/components/record/RightsPanel";
import { WordsEditor } from "@/components/record/WordsEditor";
import { DecisionForm } from "@/components/review/DecisionForm";
import { Standing } from "@/components/review/Standing";
import { StatusMark } from "@/components/review/StatusMark";
import { Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import { api } from "@/lib/api";
import { apart, clock, cx, formatDate } from "@/lib/format";
import { useServed } from "@/lib/fresh";
import type { ReviewLesson } from "@/lib/review";

const nothing = () => undefined;

/**
 * One lesson in front of its reviewer: the film, the lesson as a learner will read it, the words
 * a person confirmed, what the holder of the rights allowed, what a program could check, and the
 * decision. Nothing here can be edited: a reviewer answers, the author corrects.
 */
export function ReviewDesk({ initial }: { initial: ReviewLesson }) {
  const { t, tx, locale } = useT();
  const toast = useToast();
  const [lesson, setLesson] = useServed(initial);
  const [failure, setFailure] = useState("");
  const player = useRef<PlayerControl | null>(null);
  const [spoken, setSpoken] = useState(-1);
  const state = useRef<HTMLParagraphElement>(null);

  const { recording } = lesson;
  // a written account has nothing to play: the lesson takes the page
  const film = recording !== null && recording.kind !== "transcript";
  const plays = Boolean(recording?.playback);
  const seek = plays ? (seconds: number) => player.current?.seek(seconds) : undefined;
  const waiting = lesson.status === "review_required";
  const language = recording
    ? tx(`record.create.file.languages.${recording.language}`, recording.language.toUpperCase())
    : "";
  const checks = [...lesson.checks, { id: "craft_not_in_atlas", ok: lesson.craft_published, detail: "" }];

  /** The lesson as the server has it now, with what to say about it. */
  const refresh = async (said: string, behind = false) => {
    try {
      setLesson(await api.get<ReviewLesson>(`/review/courses/${lesson.id}`));
      setFailure(behind ? said : "");
      if (!behind) toast(said);
    } catch {
      setFailure(t("state.offline"));
    }
    // what held the keyboard may be gone with the old state: the line that says where the lesson stands takes it
    state.current?.focus();
  };

  return (
    <>
      {/* a written lesson is read in one column: its heading keeps the same measure */}
      <header className={cx("pb-8 pt-4", !film && "max-w-[46rem]")}>
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <h1 className="title-page min-w-0">
            <bdi>{lesson.title}</bdi>
          </h1>
          <StatusMark status={lesson.status} version={lesson.version} className="mt-2" />
        </div>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-muted">
          {lesson.craft_published && lesson.craft_slug ? (
            <Link href={`/crafts/${lesson.craft_slug}`} className="link-name font-semibold text-fg">
              {lesson.craft}
            </Link>
          ) : (
            <span className="font-semibold text-fg">{lesson.craft}</span>
          )}
          {lesson.contributor && <span>{t("review.by", { name: apart(lesson.contributor) })}</span>}
          {recording && <span>{t("review.desk.with", { name: apart(recording.creator) })}</span>}
          <span>
            {t(`review.kind.${lesson.kind ?? "none"}`)}
            {recording && recording.duration_seconds > 0 && (
              <>
                {" "}
                <span className="tabular-nums" dir="ltr">
                  {clock(recording.duration_seconds)}
                </span>
              </>
            )}
          </span>
          {recording && <span>{t(film ? "record.bench.spoken" : "record.bench.written", { language })}</span>}
          <span>
            {t(waiting ? "review.since" : "review.desk.changed", { date: formatDate(lesson.updated_at, locale) })}
          </span>
        </p>
        <p ref={state} tabIndex={-1} className="mt-4 max-w-[62ch] text-lg">
          {/* nobody reviews their own recording: there is nothing for this reader to decide */}
          {waiting && lesson.is_yours
            ? t("review.desk.yours")
            : t(`review.desk.next.${lesson.status}`, { n: lesson.version ?? 0 })}
        </p>

        <div className="mt-6 max-w-[46rem] space-y-4 empty:hidden">
          {!lesson.craft_published && lesson.status !== "archived" && (
            <Notice
              title={t("review.desk.craftHidden", { name: lesson.craft })}
              action={
                <Link href="/review#crafts" className="btn btn-ghost btn-sm">
                  {t("review.desk.craftHiddenAction")}
                </Link>
              }
            />
          )}
          {lesson.status === "published" && lesson.unpublished_changes && (
            <Notice>{t("review.desk.newer", { n: lesson.version ?? 0 })}</Notice>
          )}
          <Standing
            lesson={lesson}
            onMoved={(move) =>
              void refresh(
                t(
                  move === "reopen"
                    ? "review.desk.after.reopened"
                    : move === "archive"
                      ? "review.desk.after.archived"
                      : "review.desk.after.restored",
                ),
              )
            }
            onBehind={() => refresh(t("review.desk.decide.conflict"), true)}
          />
          <Problem id="desk-problem">{failure}</Problem>
        </div>
      </header>

      <div
        className={cx(
          "grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-8",
          film && "lg:grid-cols-[minmax(0,25rem)_minmax(0,1fr)]",
        )}
      >
        {film && recording && (
          <div className="lg:sticky lg:top-24 lg:self-start">
            <BenchPlayer recording={recording} working={false} control={player} version={0} onLine={setSpoken} />
          </div>
        )}

        <div className={cx("min-w-0", !film && "max-w-[46rem]")}>
          <section aria-labelledby="lesson-title" className="border-t border-line py-8">
            <h2 id="lesson-title" className="text-2xl">
              {t("review.desk.lesson.title")}
            </h2>
            <p className="mt-2 max-w-[62ch] text-muted">
              {t(plays ? "review.desk.lesson.lead" : "review.desk.lesson.leadWritten")}
            </p>
            <TongueScope language={recording?.language ?? lesson.languages[0] ?? locale}>
              {lesson.lessons.map((part, at) => (
                // a course of several lessons is read one lesson after the other: a rule between them
                <div key={part.id} className={cx("mt-6", at > 0 && "border-t border-line pt-6")}>
                  {lesson.lessons.length > 1 && (
                    <h3 className="mb-4 text-xl" dir="auto">
                      {part.title}
                    </h3>
                  )}
                  {part.blocks.length > 0 ? (
                    <Blocks
                      blocks={part.blocks}
                      onSeek={seek}
                      unpublished={lesson.status !== "published"}
                      heading={lesson.lessons.length > 1 ? "h4" : "h3"}
                    />
                  ) : (
                    <p className="text-muted">{t("review.desk.lesson.empty")}</p>
                  )}
                </div>
              ))}
              {lesson.lessons.length === 0 && <p className="mt-6 text-muted">{t("review.desk.lesson.empty")}</p>}
            </TongueScope>
          </section>

          {recording && (
            <WordsEditor
              recording={recording}
              readOnly
              seek={seek}
              spoken={spoken}
              onSaved={nothing}
              onConflict={nothing}
              onDirty={nothing}
            />
          )}
          <QuestionList
            recording={{ id: lesson.id, questions: lesson.questions }}
            readOnly
            lead={recording ? undefined : t("review.desk.lesson.questionsWritten")}
            onChanged={nothing}
            onConflict={nothing}
          />
          {recording && (
            <RightsPanel
              recording={recording}
              withdrawn={false}
              asking={null}
              onAsk={nothing}
              onAllowed={nothing}
              onConflict={nothing}
            />
          )}

          <section aria-labelledby="checks-title" className="border-t border-line py-8">
            <h2 id="checks-title" className="text-2xl">
              {t("review.desk.checks.title")}
            </h2>
            <p className="mt-2 max-w-[62ch] text-muted">{t("review.desk.checks.lead")}</p>
            <ul className="mt-4 space-y-2">
              {checks.map((check) => (
                <li key={check.id} className="flex items-start gap-2.5">
                  {check.ok ? (
                    <Check size={18} aria-hidden="true" className="mt-1 shrink-0 text-ok" />
                  ) : (
                    <X size={18} aria-hidden="true" className="mt-1 shrink-0 text-warn" />
                  )}
                  <span>
                    {tx(`review.desk.checks.${check.id}`, check.id)}
                    <span className="sr-only">
                      {" "}
                      ({t(check.ok ? "review.desk.checks.pass" : "review.desk.checks.fail")})
                    </span>
                    {!check.ok && check.detail && (
                      <span className="block text-sm text-muted">
                        {t("review.desk.checks.about", { detail: check.detail })}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {waiting && !lesson.is_yours && (
            <DecisionForm
              // what the reviewer ticked belongs to the version they read
              key={lesson.updated_at}
              lesson={lesson}
              onDecided={(decision, version) =>
                void refresh(t(`review.desk.decide.done.${decision}`, { n: version ?? 0 }))
              }
              onBehind={(gone) => refresh(gone ? t("review.desk.decide.conflict") : "", true)}
            />
          )}

          {lesson.history.length > 0 && (
            <section aria-labelledby="history-title" className="border-t border-line py-8">
              <h2 id="history-title" className="text-2xl">
                {t("review.desk.history.title")}
              </h2>
              <ol className="mt-4 divide-y divide-line border-y border-line">
                {lesson.history.map((past, i) => {
                  const ticked = lesson.checklist.filter((point) => past.checklist?.[point]);
                  return (
                    <li key={i} className="py-4">
                      <p className="font-semibold">
                        {t(`review.desk.history.${past.decision}`, { date: formatDate(past.at, locale) })}
                      </p>
                      <p className="written mt-1 max-w-[62ch] whitespace-pre-line" dir="auto">
                        {past.notes.trim() || <span className="text-muted">{t("review.desk.history.none")}</span>}
                      </p>
                      {ticked.length > 0 && (
                        <p className="mt-1 text-sm text-muted">
                          {t("review.desk.history.ticked", {
                            list: ticked.map((point) => tx(`review.desk.history.point.${point}`, point)).join(", "),
                          })}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

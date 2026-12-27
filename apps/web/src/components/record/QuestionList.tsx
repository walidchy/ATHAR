"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/Button";
import { Problem, useTrouble } from "@/components/form";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import { expectedAnswer, said, type Recording } from "@/lib/contribute";

/**
 * The questions the machine drafted from the steps, with the answer each one expects.
 * Their author cannot rewrite them here, only throw away the ones that are wrong.
 */
export function QuestionList({
  recording,
  readOnly,
  lead,
  onChanged,
  onConflict,
}: {
  /** a reviewer reads the same list from the lesson itself: only these two are needed */
  recording: Pick<Recording, "id" | "questions">;
  readOnly: boolean;
  /** where the questions come from, when it is not the steps of a recording */
  lead?: string;
  /** the list changed and nothing else did: the corrections in progress on the page are kept */
  onChanged: (next: Recording) => void;
  onConflict: () => void;
}) {
  const { t, locale } = useT();
  const trouble = useTrouble();
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const { questions } = recording;

  const remove = async (id: string, index: number) => {
    if (busy) return;
    setBusy(true);
    setFailure("");
    try {
      onChanged(await api.del<Recording>(`/contributions/${recording.id}/questions/${id}`));
      // the button that was pressed is gone with its question: the keyboard goes to the one that took its place
      const next = Math.min(index, questions.length - 2);
      requestAnimationFrame(() =>
        document.getElementById(next >= 0 ? `question-${next}-remove` : "questions-title")?.focus(),
      );
    } catch (error) {
      // gone already, or the lesson went to a reviewer in the meantime: the page is behind the server
      if (error instanceof ApiError && (error.status === 409 || error.status === 404)) onConflict();
      else setFailure(trouble(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="questions-title" className="border-t border-line py-8">
      <h2 id="questions-title" tabIndex={-1} className="text-2xl">
        {t("record.bench.questions.title")}
      </h2>
      <p className="mt-2 max-w-[62ch] text-muted">
        {lead ?? t("record.bench.questions.lead")}
        {!readOnly && questions.length > 0 && <> {t("record.bench.questions.prune")}</>}
      </p>
      {questions.length === 0 ? (
        <p className="mt-4 text-muted">{t("record.bench.questions.none")}</p>
      ) : (
        <ol className="mt-5 space-y-3">
          {questions.map((question, i) => {
            const expected = expectedAnswer(question, locale);
            return (
              <li key={question.id} className="panel flex items-start gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    <span className="tabular-nums text-muted">{i + 1}. </span>
                    <span dir="auto">{said(question.prompt, locale)}</span>
                  </p>
                  {(question.type === "single" || question.type === "multiple") && question.options.length > 0 && (
                    <p className="mt-2 text-sm text-muted">
                      {t("record.bench.questions.choices")}{" "}
                      {question.options.map((option) => said(option.label, locale)).join(", ")}
                    </p>
                  )}
                  {expected.kind === "order" || expected.kind === "set" ? (
                    <div className="mt-2 text-sm">
                      <p>{t("record.bench.questions.answer")}</p>
                      {expected.kind === "order" ? (
                        <ol className="mt-1 list-decimal ps-6" dir="auto">
                          {expected.items.map((item, at) => (
                            <li key={at}>{item}</li>
                          ))}
                        </ol>
                      ) : (
                        <ul className="mt-1 list-disc ps-6 font-semibold" dir="auto">
                          {expected.items.map((item, at) => (
                            <li key={at}>{item}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : expected.kind === "pairs" ? (
                    <div className="mt-2 text-sm">
                      <p>{t("record.bench.questions.answer")}</p>
                      <dl className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-0.5">
                        {expected.items.map(([thing, goesWith], at) => (
                          <div key={at} className="col-span-2 grid grid-cols-subgrid">
                            <dt className="text-muted" dir="auto">
                              {thing}
                            </dt>
                            <dd className="font-semibold" dir="auto">
                              {goesWith}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  ) : (
                    <p className="mt-2 text-sm">
                      {t("record.bench.questions.answer")}{" "}
                      <bdi className="font-semibold">
                        {expected.kind === "truth"
                          ? t(expected.value ? "record.bench.questions.yes" : "record.bench.questions.no")
                          : expected.text}
                      </bdi>
                    </p>
                  )}
                </div>
                {!readOnly && (
                  <Button
                    id={`question-${i}-remove`}
                    className="btn btn-ghost btn-sm px-2.5"
                    aria-label={t("record.bench.questions.remove", { n: i + 1 })}
                    busy={busy}
                    onClick={() => void remove(question.id, i)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </Button>
                )}
              </li>
            );
          })}
        </ol>
      )}
      <div className="mt-4">
        <Problem id="questions-problem">{failure}</Problem>
      </div>
    </section>
  );
}

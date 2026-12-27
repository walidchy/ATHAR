"use client";

import { useState } from "react";
import { Entry, Ledger } from "@/components/admin/Ledger";
import { Problem, useTrouble } from "@/components/form";
import { useToast } from "@/components/Providers";
import { Notice, WideTable } from "@/components/ui";
import { useT } from "@/i18n/client";
import { indexBehind, measureIsOld, type Evaluation, type IndexStatus, type Knowledge, type Rates } from "@/lib/admin";
import { api, useApi } from "@/lib/api";
import { formatDate, ltr, number, share } from "@/lib/format";

const ANSWERABLE = [
  "answered",
  "closest_shown",
  "refused",
  "answered_wrong_passage",
  "closest_wrong_passage",
] as const satisfies readonly (keyof Rates["answerable_outcomes"])[];
const UNANSWERABLE = [
  "refused_correctly",
  "shown_as_closest",
  "wrongly_answered",
] as const satisfies readonly (keyof Rates["unanswerable_outcomes"])[];

/**
 * What the mentor can search and how well it finds the right passage. Both buttons run on the
 * server for a while: each says so in its label and keeps the keyboard until it is done.
 */
export function KnowledgeDesk({ initial }: { initial: Knowledge }) {
  const { t, tx, locale } = useT();
  const toast = useToast();
  const trouble = useTrouble();
  const { data, reload } = useApi<Knowledge>("/admin/knowledge", initial);
  const { index, evaluation, unanswered } = data ?? initial;
  const [busy, setBusy] = useState<"" | "rebuild" | "measure">("");
  const [failure, setFailure] = useState<{ at: "rebuild" | "measure"; text: string } | null>(null);

  const run = async (what: "rebuild" | "measure") => {
    if (busy) return;
    setBusy(what);
    setFailure(null);
    try {
      if (what === "rebuild") {
        const built = await api.post<IndexStatus>("/admin/knowledge/reindex");
        await reload();
        toast(t("admin.knowledge.index.rebuilt", { n: built.chunks }));
      } else {
        await api.post<Evaluation>("/admin/knowledge/evaluate");
        await reload();
        toast(t("admin.knowledge.quality.measured"));
      }
    } catch (error) {
      setFailure({ at: what, text: trouble(error) });
    } finally {
      setBusy("");
    }
  };

  return (
    <>
      <section aria-labelledby="index-title" className="pt-10">
        <h2 id="index-title" className="text-2xl">
          {t("admin.knowledge.index.title")}
        </h2>
        {indexBehind(index) ? (
          <div className="mt-4">
            <Notice tone="warn">{t("admin.knowledge.index.behind", { n: index.embedded, total: index.chunks })}</Notice>
          </div>
        ) : (
          <p className="mt-2 text-muted">{t("admin.knowledge.index.all", { n: index.chunks })}</p>
        )}
        <Ledger className="mt-5 max-w-[34rem]">
          <Entry label={t("admin.knowledge.index.engine")}>
            <bdi dir="ltr">{index.embedder}</bdi>
          </Entry>
          {Object.entries(index.by_kind).map(([kind, count]) => (
            <Entry key={kind} label={tx(`admin.knowledge.index.kind.${kind}`, kind)}>
              {number(count, locale)}
            </Entry>
          ))}
        </Ledger>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
          <button
            type="button"
            className="btn btn-ghost"
            aria-disabled={busy === "rebuild" || undefined}
            aria-describedby="rebuild-help"
            onClick={() => void run("rebuild")}
          >
            {busy === "rebuild" ? t("admin.knowledge.index.rebuilding") : t("admin.knowledge.index.rebuild")}
          </button>
          <p id="rebuild-help" className="text-sm text-muted">
            {t("admin.knowledge.index.rebuildHelp")}
          </p>
        </div>
        {failure?.at === "rebuild" && (
          <div className="mt-3 max-w-[34rem]">
            <Problem id="rebuild-problem">{failure.text}</Problem>
          </div>
        )}
      </section>

      <section aria-labelledby="quality-title" className="mt-14">
        <h2 id="quality-title" className="text-2xl">
          {t("admin.knowledge.quality.title")}
        </h2>
        <p className="mt-2 max-w-[68ch] text-muted">{t("admin.knowledge.quality.lead")}</p>
        <p className="mt-4">
          {evaluation
            ? t("admin.knowledge.quality.ran", {
                date: formatDate(evaluation.ran_at, locale, true),
                engine: ltr(evaluation.embedder),
                version: ltr(evaluation.dataset),
              })
            : t("admin.knowledge.quality.never")}
        </p>
        {evaluation && measureIsOld({ index, evaluation }) && (
          <div className="mt-4">
            <Notice tone="warn">{t("admin.knowledge.quality.old")}</Notice>
          </div>
        )}
        <div className="mt-5">
          <button
            type="button"
            className={evaluation ? "btn btn-ghost" : "btn btn-env"}
            aria-disabled={busy === "measure" || undefined}
            onClick={() => void run("measure")}
          >
            {busy === "measure"
              ? t("admin.knowledge.quality.measuring")
              : t(evaluation ? "admin.knowledge.quality.again" : "admin.knowledge.quality.measure")}
          </button>
        </div>
        {failure?.at === "measure" && (
          <div className="mt-3 max-w-[34rem]">
            <Problem id="measure-problem">{failure.text}</Problem>
          </div>
        )}

        {evaluation && (
          <>
            <Ledger className="mt-8 max-w-[34rem]">
              <Entry label={t("admin.knowledge.quality.first")}>
                {share(evaluation.overall.retrieval.hit_at_1, locale)}
              </Entry>
              <Entry label={t("admin.knowledge.quality.firstThree")}>
                {share(evaluation.overall.retrieval.hit_at_3, locale)}
              </Entry>
              <Entry label={t("admin.knowledge.quality.mrr")}>
                {number(evaluation.overall.retrieval.mrr, locale, 3)}
              </Entry>
            </Ledger>

            <div className="mt-10 grid gap-x-14 gap-y-10 md:grid-cols-2">
              <div>
                <h3 className="text-lg">
                  {t("admin.knowledge.quality.answerable", { n: evaluation.overall.answerable })}
                </h3>
                <Ledger className="mt-3">
                  {ANSWERABLE.map((outcome) => (
                    <Entry key={outcome} label={t(`admin.knowledge.quality.outcome.${outcome}`)}>
                      {share(evaluation.overall.answerable_outcomes[outcome], locale)}
                    </Entry>
                  ))}
                </Ledger>
              </div>
              <div>
                <h3 className="text-lg">
                  {t("admin.knowledge.quality.unanswerable", { n: evaluation.overall.unanswerable })}
                </h3>
                <Ledger className="mt-3">
                  {UNANSWERABLE.map((outcome) => (
                    <Entry key={outcome} label={t(`admin.knowledge.quality.outcome.${outcome}`)}>
                      {share(evaluation.overall.unanswerable_outcomes[outcome], locale)}
                    </Entry>
                  ))}
                </Ledger>
              </div>
            </div>

            <h3 id="by-language" className="mt-10 text-lg">
              {t("admin.knowledge.quality.byLanguage")}
            </h3>
            <WideTable labelledBy="by-language" className="mt-3">
              <table className="table max-w-[44rem]" aria-labelledby="by-language">
                <thead>
                  <tr>
                    <th scope="col">{t("admin.knowledge.quality.language")}</th>
                    <th scope="col" className="num">
                      {t("admin.knowledge.quality.questions")}
                    </th>
                    <th scope="col" className="num">
                      {t("admin.knowledge.quality.first")}
                    </th>
                    <th scope="col" className="num">
                      {t("admin.knowledge.quality.firstThree")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(evaluation.by_language).map(([code, rates]) => (
                    <tr key={code}>
                      <th scope="row" className="font-medium text-fg">
                        {tx(`admin.language.${code}`, code)}
                      </th>
                      <td className="num">{number(rates.answerable, locale)}</td>
                      <td className="num">{share(rates.retrieval.hit_at_1, locale)}</td>
                      <td className="num">{share(rates.retrieval.hit_at_3, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </WideTable>

            <h3 className="mt-10 text-lg">
              {evaluation.misses.length
                ? t("admin.knowledge.quality.misses", { n: evaluation.misses.length })
                : t("admin.knowledge.quality.noMisses")}
            </h3>
            <ul className="mt-3 divide-y divide-[var(--line)] border-y border-line empty:hidden">
              {evaluation.misses.map((miss, at) => (
                <li key={at} className="py-3">
                  <p className="font-medium">
                    <bdi lang={miss.lang}>{miss.q}</bdi>
                  </p>
                  <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                    <span>{tx(`admin.knowledge.quality.outcome.${miss.outcome}`, miss.outcome)}</span>
                    {miss.passage && <span>{t("admin.knowledge.quality.gave", { passage: miss.passage })}</span>}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section aria-labelledby="asked-title" id="asked" className="mt-14">
        <h2 id="asked-title" className="text-2xl">
          {t("admin.knowledge.asked.title")}
        </h2>
        <p className="mt-2 max-w-[68ch] text-muted">{t("admin.knowledge.asked.lead")}</p>
        {unanswered.length === 0 ? (
          <p className="mt-5">{t("admin.knowledge.asked.none")}</p>
        ) : (
          <ul className="mt-5 divide-y divide-[var(--line)] border-y border-line">
            {unanswered.map((asked) => (
              <li key={asked.question} className="py-3">
                <p className="font-medium">
                  <bdi>{asked.question}</bdi>
                </p>
                <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                  <span>{t("admin.knowledge.asked.times", { n: asked.times })}</span>
                  <span>{t("admin.knowledge.asked.last", { date: formatDate(asked.last, locale) })}</span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

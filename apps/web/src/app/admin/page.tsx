import type { Metadata } from "next";
import Link from "next/link";
import { Hourglass, TriangleAlert } from "lucide-react";
import { AdminPage, adminRead, adminTitle } from "@/components/admin/AdminPage";
import { Entry, Ledger } from "@/components/admin/Ledger";
import { GLAZE, LevelStar } from "@/components/ui";
import { JOB_STATUS, levelRows, waiting, type Overview, type SystemInfo } from "@/lib/admin";
import { number } from "@/lib/format";
import { getI18n } from "@/lib/server";

export const generateMetadata = (): Promise<Metadata> => adminTitle("overview");

export default async function AdminOverviewPage() {
  const got = await adminRead<[Overview, SystemInfo]>("/admin", "/admin/overview", "/admin/system");
  if (got.stop) return got.stop;
  const [overview, system] = got.data;
  const { t, locale } = await getI18n();
  const count = (value: number) => number(value, locale);
  const list = waiting(overview, system);
  const jobs = JOB_STATUS.filter((status) => overview.jobs[status]);

  return (
    <AdminPage section="overview" lead={t("admin.overview.lead")}>
      <section aria-labelledby="waiting-title" className="pt-10">
        <h2 id="waiting-title" className="text-2xl">
          {t("admin.overview.waiting.title")}
        </h2>
        {list.length === 0 ? (
          <p className="mt-3 text-muted">{t("admin.overview.waiting.none")}</p>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--line)] border-y border-line">
            {list.map((item) => {
              const pressing = item.what === "worker" || item.what === "stopped";
              const Sign = pressing ? TriangleAlert : Hourglass;
              return (
                <li key={item.what} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3">
                  <span className="flex min-w-0 items-start gap-2.5">
                    <Sign
                      size={18}
                      aria-hidden="true"
                      className={pressing ? "mt-1 shrink-0 text-[var(--warn)]" : "mt-1 shrink-0 text-muted"}
                    />
                    {t(`admin.overview.waiting.${item.what}`, { n: item.count })}
                  </span>
                  <Link href={item.href} className="link">
                    {t(`admin.overview.waiting.${item.what}Do`)}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="wall-title" className="mt-12">
        <h2 id="wall-title" className="text-2xl">
          {t("admin.overview.wall.title")}
        </h2>
        <p className="mt-2 text-muted">{t("admin.overview.wall.lead", { n: overview.atlas.crafts })}</p>
        <ul className="mt-5 grid max-w-[44rem] gap-y-3">
          {levelRows(overview.atlas.by_level).map(({ level, count: crafts, share }) => (
            <li key={level} className="grid grid-cols-[9.5rem_2.5rem_minmax(0,1fr)] items-center gap-x-4">
              <span className="inline-flex items-center gap-2 font-semibold">
                <LevelStar level={level} size={16} />
                {t(`level.${level}`)}
              </span>
              <span className="text-end font-semibold tabular-nums">{count(crafts)}</span>
              <span className="block h-2 bg-[color-mix(in_srgb,var(--fg)_8%,transparent)]">
                <span className="block h-full" style={{ width: `${share}%`, background: GLAZE[level] }} />
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-5">
          <Link href="/admin/catalogue#crafts" className="link">
            {t("admin.overview.wall.open")}
          </Link>
        </p>
      </section>

      <div className="mt-12 grid gap-x-14 gap-y-10 md:grid-cols-2">
        <section aria-labelledby="people-title">
          <h2 id="people-title" className="text-xl">
            {t("admin.overview.people.title")}
          </h2>
          <Ledger className="mt-4">
            <Entry label={t("admin.overview.people.accounts")}>{count(overview.people.accounts)}</Entry>
            <Entry label={t("admin.overview.people.active")}>{count(overview.people.active_this_week)}</Entry>
            <Entry label={t("admin.overview.people.fresh")}>{count(overview.people.new_this_week)}</Entry>
          </Ledger>
        </section>

        <section aria-labelledby="content-title">
          <h2 id="content-title" className="text-xl">
            {t("admin.overview.content.title")}
          </h2>
          <Ledger className="mt-4">
            <Entry label={t("admin.overview.content.published")}>{count(overview.content.courses_published)}</Entry>
            <Entry label={t("admin.overview.content.waiting")}>{count(overview.content.courses_waiting)}</Entry>
            <Entry label={t("admin.overview.content.recordings")}>{count(overview.content.recordings)}</Entry>
            <Entry part label={t("admin.overview.content.recordingsPublished")}>
              {count(overview.content.recordings_published)}
            </Entry>
            <Entry label={t("admin.overview.content.workshops")}>{count(overview.content.workshops)}</Entry>
          </Ledger>
        </section>

        <section aria-labelledby="learning-title">
          <h2 id="learning-title" className="text-xl">
            {t("admin.overview.learning.title")}
          </h2>
          <Ledger className="mt-4">
            <Entry label={t("admin.overview.learning.enrollments")}>{count(overview.learning.enrollments)}</Entry>
            <Entry label={t("admin.overview.learning.lessons")}>{count(overview.learning.lessons_completed)}</Entry>
            <Entry label={t("admin.overview.learning.quizzes")}>{count(overview.learning.quiz_attempts)}</Entry>
            <Entry part label={t("admin.overview.learning.quizzesPassed")}>
              {count(overview.learning.quiz_passed)}
            </Entry>
            <Entry label={t("admin.overview.learning.challenges")}>{count(overview.learning.challenges_tried)}</Entry>
            <Entry part label={t("admin.overview.learning.challengesPassed")}>
              {count(overview.learning.challenges_passed)}
            </Entry>
          </Ledger>
        </section>

        <section aria-labelledby="tutor-title">
          <h2 id="tutor-title" className="text-xl">
            {t("admin.overview.tutor.title")}
          </h2>
          <Ledger className="mt-4">
            <Entry label={t("admin.overview.tutor.questions")}>{count(overview.tutor.questions)}</Entry>
            <Entry part label={t("admin.overview.tutor.silent")}>
              {count(overview.tutor.not_in_sources)}
            </Entry>
            <Entry part label={t("admin.overview.tutor.closest")}>
              {count(overview.tutor.closest_passage_only)}
            </Entry>
            <Entry label={t("admin.overview.tutor.helpful")}>{count(overview.tutor.marked_helpful)}</Entry>
            <Entry label={t("admin.overview.tutor.unhelpful")}>{count(overview.tutor.marked_unhelpful)}</Entry>
          </Ledger>
          <p className="mt-3">
            <Link href="/admin/knowledge#asked" className="link">
              {t("admin.overview.tutor.open")}
            </Link>
          </p>
        </section>

        <section aria-labelledby="jobs-title">
          <h2 id="jobs-title" className="text-xl">
            {t("admin.overview.jobs.title")}
          </h2>
          {jobs.length === 0 ? (
            <p className="mt-4 text-muted">{t("admin.overview.jobs.none")}</p>
          ) : (
            <>
              <Ledger className="mt-4">
                {jobs.map((status) => (
                  <Entry key={status} label={t(`admin.jobs.status.${status}`)}>
                    {count(overview.jobs[status] ?? 0)}
                  </Entry>
                ))}
              </Ledger>
              <p className="mt-3">
                <Link href="/admin/jobs" className="link">
                  {t("admin.overview.jobs.open")}
                </Link>
              </p>
            </>
          )}
        </section>
      </div>
    </AdminPage>
  );
}

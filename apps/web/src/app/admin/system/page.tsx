import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, adminRead, adminTitle } from "@/components/admin/AdminPage";
import { Entry, LedgerSection } from "@/components/admin/Ledger";
import { Notice, WideTable } from "@/components/ui";
import { concerns, size, type AiUsage, type Mail, type SystemInfo } from "@/lib/admin";
import { dollars, formatDate, number } from "@/lib/format";
import { getI18n } from "@/lib/server";

export const generateMetadata = (): Promise<Metadata> => adminTitle("system");

const ENVIRONMENTS = ["development", "production", "test"] as const;
const MAIL_STATES = ["queued", "sent", "failed"] as const;

export default async function AdminSystemPage() {
  const got = await adminRead<[SystemInfo, AiUsage, Mail[]]>(
    "/admin/system",
    "/admin/system",
    "/admin/ai-usage",
    "/admin/outbox",
  );
  if (got.stop) return got.stop;
  const [system, usage, outbox] = got.data;
  const { t, locale } = await getI18n();

  const bytes = (value: number) => {
    const [amount, unit] = size(value);
    return `${number(amount, locale, 1)} ${t(`admin.unit.${unit}`)}`;
  };
  const yesNo = (value: boolean) => t(value ? "action.yes" : "action.no");
  const code = (text: string) => <bdi dir="ltr">{text}</bdi>;
  const environment = ENVIRONMENTS.find((name) => name === system.environment);
  /** what a model call was for, when the server names it in a way this page knows */
  const purpose = (operation: string) =>
    operation === "embed"
      ? t("admin.system.spend.operation.embed")
      : operation.startsWith("tutor.")
        ? t("admin.system.spend.operation.tutor")
        : operation;

  return (
    <AdminPage section="system" lead={t("admin.system.lead")}>
      <div className="mt-8 grid max-w-[46rem] gap-3 empty:hidden">
        {concerns(system).map((concern) => (
          <Notice key={concern} tone="warn">
            {t(`admin.system.concern.${concern}`, { n: system.films.unavailable })}
            {concern === "films" && (
              <>
                {" "}
                <Link href="/admin/sources" className="link-text">
                  {t("admin.system.concern.filmsLink")}
                </Link>
              </>
            )}
          </Notice>
        ))}
      </div>

      <div className="mt-10 grid gap-x-14 gap-y-10 md:grid-cols-2">
        {/* each side fills on its own: the lists are of different lengths */}
        <div className="grid content-start gap-y-10">
          <LedgerSection id="server" title={t("admin.system.server.title")}>
            <Entry label={t("admin.system.server.environment")}>
              {environment ? t(`admin.system.server.env.${environment}`) : code(system.environment)}
            </Entry>
            <Entry label={t("admin.system.server.python")}>{code(system.python)}</Entry>
            <Entry label={t("admin.system.server.database")}>{code(system.database)}</Entry>
            {system.schema_revision && (
              <Entry label={t("admin.system.server.schema")}>{code(system.schema_revision)}</Entry>
            )}
          </LedgerSection>
          <LedgerSection id="engines" title={t("admin.system.engines.title")}>
            <Entry label={t("admin.system.engines.answers")}>
              {system.engines.answers === "quotes" ? t("admin.system.engines.quotes") : code(system.engines.answers)}
            </Entry>
            <Entry label={t("admin.system.engines.search")}>{code(system.engines.embeddings)}</Entry>
            <Entry label={t("admin.system.engines.speech")}>
              {system.engines.speech ? code(system.engines.speech) : t("admin.system.engines.none")}
            </Entry>
          </LedgerSection>
          <LedgerSection id="films" title={t("admin.system.films.title")}>
            <Entry label={t("admin.system.films.shown")}>{number(system.films.shown, locale)}</Entry>
            <Entry label={t("admin.system.films.gone")}>{number(system.films.unavailable, locale)}</Entry>
            <Entry label={t("admin.system.films.checked")}>
              {system.films.last_checked
                ? formatDate(system.films.last_checked, locale, true)
                : t("admin.system.films.never")}
            </Entry>
            <Entry label={t("admin.system.films.key")}>{yesNo(system.settings.youtube_api)}</Entry>
          </LedgerSection>
        </div>
        <div className="grid content-start gap-y-10">
          <LedgerSection id="worker" title={t("admin.system.worker.title")}>
            <Entry label={t("admin.system.worker.state")}>
              {t(
                !system.worker.enabled
                  ? "admin.system.worker.off"
                  : system.worker.alive
                    ? "admin.system.worker.running"
                    : "admin.system.worker.stopped",
              )}
            </Entry>
            <Entry label={t("admin.system.worker.together")}>{number(system.worker.concurrency, locale)}</Entry>
            <Entry label={t("admin.system.disk.recordings")}>{bytes(system.storage.recordings_bytes)}</Entry>
            <Entry label={t("admin.system.disk.free")}>{bytes(system.storage.disk_free_bytes)}</Entry>
          </LedgerSection>
          <LedgerSection id="limits" title={t("admin.system.limits.title")}>
            <Entry label={t("admin.system.limits.upload")}>
              {number(system.settings.max_upload_mb, locale)} {t("admin.unit.MB")}
            </Entry>
            <Entry label={t("admin.system.limits.minutes")}>
              {t("admin.system.limits.minutesValue", { n: system.settings.max_video_minutes })}
            </Entry>
            <Entry label={t("admin.system.limits.questions")}>
              {number(system.settings.tutor_questions_per_hour, locale)}
            </Entry>
            <Entry label={t("admin.system.limits.session")}>
              {system.settings.session_hours % 24 === 0
                ? t("admin.system.limits.sessionDays", { n: system.settings.session_hours / 24 })
                : t("admin.system.limits.sessionValue", { n: system.settings.session_hours })}
            </Entry>
            <Entry label={t("admin.system.limits.cookie")}>{yesNo(system.settings.cookie_secure)}</Entry>
            <Entry label={t("admin.system.limits.demo")}>
              {t(system.settings.demo_accounts ? "admin.system.limits.present" : "admin.system.limits.absent")}
            </Entry>
          </LedgerSection>
        </div>
      </div>

      <section aria-labelledby="spend-title" className="mt-14">
        <h2 id="spend-title" className="text-2xl">
          {t("admin.system.spend.title")}
        </h2>
        <p className="mt-2 max-w-[68ch] text-muted">
          {t("admin.system.spend.lead", {
            spent: dollars(usage.spent_last_24h_usd, locale),
            budget: dollars(usage.budget_usd_per_day, locale),
          })}
        </p>
        {usage.rows.length === 0 ? (
          <p className="mt-4">{t("admin.system.spend.none", { n: usage.window_days })}</p>
        ) : (
          <WideTable labelledBy="spend-window" className="mt-5">
            <table className="table">
              <caption id="spend-window" className="mb-2 text-start text-sm font-semibold text-muted">
                {t("admin.system.spend.window", { n: usage.window_days })}
              </caption>
              <thead>
                <tr>
                  <th scope="col">{t("admin.system.spend.engine")}</th>
                  <th scope="col">{t("admin.system.spend.used")}</th>
                  <th scope="col" className="num">
                    {t("admin.system.spend.calls")}
                  </th>
                  <th scope="col" className="num">
                    {t("admin.system.spend.failed")}
                  </th>
                  <th scope="col" className="num">
                    {t("admin.system.spend.time")}
                  </th>
                  <th scope="col" className="num">
                    {t("admin.system.spend.cost")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {usage.rows.map((row) => (
                  <tr key={`${row.model} ${row.operation}`}>
                    <th scope="row" className="whitespace-normal font-medium text-fg">
                      {code(row.model)}
                    </th>
                    <td>{purpose(row.operation)}</td>
                    <td className="num">{number(row.calls, locale)}</td>
                    <td className="num">{number(row.failed, locale)}</td>
                    <td className="num">
                      {t("admin.system.spend.seconds", { n: number(row.avg_ms / 1000, locale, 1) })}
                    </td>
                    <td className="num">{dollars(row.cost_usd, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </WideTable>
        )}
      </section>

      <section aria-labelledby="mail-title" className="mt-14">
        <h2 id="mail-title" className="text-2xl">
          {t("admin.system.mail.title")}
        </h2>
        <p className="mt-2 max-w-[68ch] text-muted">
          {t(system.mail === "smtp" ? "admin.system.mail.smtp" : "admin.system.mail.outbox")}
        </p>
        {outbox.length === 0 ? (
          <p className="mt-4">{t("admin.system.mail.none")}</p>
        ) : (
          <>
            <h3 className="mt-6 text-lg">{t("admin.system.mail.latest", { n: outbox.length })}</h3>
            {outbox.every((mail) => mail.body === null) && (
              <p className="mt-2 max-w-[68ch] text-sm text-muted">{t("admin.system.mail.hidden")}</p>
            )}
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {outbox.map((mail) => {
                const state = MAIL_STATES.find((name) => name === mail.status);
                return (
                  <li key={mail.id} className="py-3.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                      <p className="min-w-0 font-medium">
                        <bdi>{mail.subject}</bdi>
                      </p>
                      <p className="shrink-0 text-sm tabular-nums text-muted">
                        {formatDate(mail.created_at, locale, true)}
                      </p>
                    </div>
                    <p className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                      <span className="break-all">{t("admin.system.mail.to", { address: mail.to })}</span>
                      <span>{state ? t(`admin.system.mail.status.${state}`) : mail.status}</span>
                      {mail.error && <span className="break-words">{code(mail.error)}</span>}
                    </p>
                    {mail.body !== null && (
                      <details className="fold mt-2 text-sm">
                        <summary>{t("admin.system.mail.read")}</summary>
                        <p dir="auto" className="written mt-2 max-w-[68ch] whitespace-pre-wrap break-words">
                          {mail.body}
                        </p>
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
    </AdminPage>
  );
}

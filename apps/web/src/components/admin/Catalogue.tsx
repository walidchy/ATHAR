"use client";

import Link from "next/link";
import { useState } from "react";
import { EyeOff } from "lucide-react";
import { handOver, Problem, useTrouble } from "@/components/form";
import { useToast } from "@/components/Providers";
import { StatusMark } from "@/components/review/StatusMark";
import { LevelStar } from "@/components/ui";
import { useT } from "@/i18n/client";
import { findCrafts, type CourseRow, type CraftRow, type WorkshopRow } from "@/lib/admin";
import { api, ApiError, useApi } from "@/lib/api";
import { formatDate, listOf } from "@/lib/format";

/** Where a craft or a studio stands, and the switch that changes it. */
function Switch({
  id,
  open,
  state,
  action,
  label,
  busy,
  onFlip,
}: {
  id: string;
  open: boolean;
  state: string;
  action: string;
  label: string;
  busy: boolean;
  onFlip: () => void;
}) {
  return (
    <div className="flex items-center gap-x-4">
      {open ? (
        <span className="text-sm text-muted">{state}</span>
      ) : (
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
          <EyeOff size={15} aria-hidden="true" />
          {state}
        </span>
      )}
      <button
        type="button"
        id={id}
        className="btn btn-ghost btn-sm min-w-[5.5rem]"
        aria-disabled={busy || undefined}
        aria-label={label}
        onClick={onFlip}
      >
        {action}
      </button>
    </div>
  );
}

/**
 * What is open to the public. A lesson is decided on at its review desk; a craft and a studio
 * are shown or hidden here, at once and without losing anything, so neither is asked twice.
 */
export function Catalogue({
  courses,
  crafts: firstCrafts,
  workshops: firstWorkshops,
}: {
  courses: CourseRow[];
  crafts: CraftRow[];
  workshops: WorkshopRow[];
}) {
  const { t, tx, locale } = useT();
  const toast = useToast();
  const trouble = useTrouble();
  const crafts = useApi<CraftRow[]>("/admin/crafts", firstCrafts);
  const workshops = useApi<WorkshopRow[]>("/admin/workshops", firstWorkshops);
  const allCrafts = crafts.data ?? firstCrafts;
  const allWorkshops = workshops.data ?? firstWorkshops;

  const [query, setQuery] = useState("");
  const [onlyHidden, setOnlyHidden] = useState(false);
  const hidden = allCrafts.filter((craft) => !craft.is_published).length;
  const shown = findCrafts(
    allCrafts.filter((craft) => !onlyHidden || !craft.is_published),
    query,
  );
  /** the switch being thrown, so that it cannot be thrown twice */
  const [busy, setBusy] = useState("");
  /** what stopped a switch, said under the row it belongs to */
  const [failure, setFailure] = useState<{ at: string; text: string } | null>(null);

  const flip = async (
    kind: "crafts" | "workshops",
    row: { slug: string; is_published: boolean },
    name: string,
    button: string,
  ) => {
    if (busy) return;
    const list = kind === "crafts" ? crafts : workshops;
    const words = kind === "crafts" ? "crafts" : "studios";
    const opening = !row.is_published;
    setBusy(button);
    setFailure(null);
    try {
      await api.patch(`/admin/${kind}/${row.slug}`, { is_published: opening });
      await list.reload();
      toast(
        kind === "crafts"
          ? t(opening ? "admin.catalogue.crafts.nowShown" : "admin.catalogue.crafts.nowHidden", { name })
          : t(opening ? "admin.catalogue.studios.nowOpen" : "admin.catalogue.studios.nowClosed", { name }),
      );
      // a row that left the filtered list takes the keyboard with it: the heading of its list takes it back
      handOver(button, `${words}-title`);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        toast(t("admin.catalogue.behind"), "warn");
        await list.reload();
        document.getElementById(`${words}-title`)?.focus();
      } else setFailure({ at: button, text: trouble(error, { 409: t("admin.catalogue.studios.refused") }) });
    } finally {
      setBusy("");
    }
  };

  return (
    <>
      <nav aria-label={t("admin.catalogue.onPage")} className="mt-6">
        <ul className="flex flex-wrap gap-x-6 gap-y-1">
          {(
            [
              ["lessons", courses.length],
              ["crafts", allCrafts.length],
              ["studios", allWorkshops.length],
            ] as const
          ).map(([part, count]) => (
            <li key={part}>
              <a href={`#${part}`} className="link">
                {t(`admin.catalogue.${part}.title`)}
              </a>
              <span className="ms-1.5 tabular-nums text-muted">{count}</span>
            </li>
          ))}
        </ul>
      </nav>

      <section aria-labelledby="lessons-title" id="lessons" className="pt-10">
        <h2 id="lessons-title" className="text-2xl">
          {t("admin.catalogue.lessons.title")}
        </h2>
        <p className="mt-2 max-w-[68ch] text-muted">{t("admin.catalogue.lessons.lead")}</p>
        {courses.length === 0 ? (
          <p className="mt-5 text-muted">{t("admin.catalogue.lessons.none")}</p>
        ) : (
          <ul className="mt-5 divide-y divide-[var(--line)] border-y border-line">
            {courses.map((course) => (
              <li key={course.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 py-4">
                <div className="min-w-0 flex-1 basis-80">
                  <p className="text-lg font-semibold leading-snug">
                    <Link
                      href={`/review/${course.id}`}
                      className="underline-offset-4 hover:underline"
                      aria-label={t("admin.catalogue.lessons.deskOf", { title: course.title })}
                    >
                      <bdi>{course.title}</bdi>
                    </Link>
                  </p>
                  <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                    <span>{course.craft}</span>
                    <span>{tx(`admin.catalogue.lessons.origin.${course.origin}`, course.origin)}</span>
                    <span>
                      {listOf(
                        course.languages.map((code) => tx(`admin.language.${code}`, code)),
                        locale,
                      )}
                    </span>
                    <span>{t("admin.catalogue.lessons.learners", { n: course.learners })}</span>
                    <span>{t("admin.catalogue.lessons.changed", { date: formatDate(course.updated_at, locale) })}</span>
                  </p>
                </div>
                <StatusMark status={course.status} version={course.version} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="crafts-title" id="crafts" className="mt-14">
        <h2 id="crafts-title" tabIndex={-1} className="text-2xl">
          {t("admin.catalogue.crafts.title")}
        </h2>
        <p className="mt-2 max-w-[68ch] text-muted">{t("admin.catalogue.crafts.lead")}</p>
        <div className="mt-5 flex flex-wrap items-end gap-x-6 gap-y-3">
          <div className="w-full max-w-[22rem]">
            <label className="label" htmlFor="crafts-find">
              {t("admin.catalogue.crafts.find")}
            </label>
            <input
              id="crafts-find"
              type="search"
              className="field"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoComplete="off"
              dir="auto"
            />
          </div>
          <label
            htmlFor="crafts-hidden"
            className="flex min-h-[2.9rem] cursor-pointer items-center gap-2.5 font-medium"
          >
            <input
              id="crafts-hidden"
              type="checkbox"
              className="h-4 w-4 shrink-0"
              checked={onlyHidden}
              onChange={(event) => setOnlyHidden(event.target.checked)}
              style={{ accentColor: "var(--env-accent)" }}
            />
            {t("admin.catalogue.crafts.onlyHidden")}
          </label>
        </div>
        <p role="status" className="mt-5 flex flex-wrap gap-x-4 text-muted">
          {shown.length === 0 ? (
            t("admin.catalogue.crafts.none")
          ) : (
            <>
              <span>{t("admin.catalogue.crafts.count", { n: shown.length })}</span>
              {hidden > 0 && !onlyHidden && <span>{t("admin.catalogue.crafts.hiddenCount", { n: hidden })}</span>}
            </>
          )}
        </p>
        <ul className="mt-3 divide-y divide-[var(--line)] border-y border-line empty:hidden">
          {shown.map((craft) => {
            const button = `craft-${craft.slug}`;
            return (
              <li key={craft.slug} className="py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-baseline gap-x-3 font-semibold leading-snug">
                      <span className="inline-flex items-baseline gap-2">
                        <LevelStar level={craft.level} size={14} className="translate-y-px" />
                        {craft.is_published ? (
                          <Link href={`/crafts/${craft.slug}`} className="underline-offset-4 hover:underline">
                            {craft.name}
                          </Link>
                        ) : (
                          craft.name
                        )}
                      </span>
                      {craft.native_name && craft.native_name !== craft.name && (
                        <span lang="ar" dir="rtl" className="font-normal text-muted">
                          {craft.native_name}
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                      <span>{t(`level.${craft.level}`)}</span>
                      <span>{tx(`family.${craft.family}`, craft.family)}</span>
                      {craft.place && <span>{craft.place}</span>}
                      {craft.origin === "community" && <span>{t("admin.catalogue.crafts.community")}</span>}
                    </p>
                  </div>
                  <Switch
                    id={button}
                    open={craft.is_published}
                    state={t(craft.is_published ? "admin.catalogue.crafts.shown" : "admin.catalogue.crafts.hidden")}
                    action={t(craft.is_published ? "admin.catalogue.crafts.hide" : "admin.catalogue.crafts.show")}
                    label={t(craft.is_published ? "admin.catalogue.crafts.hideOf" : "admin.catalogue.crafts.showOf", {
                      name: craft.name,
                    })}
                    busy={busy === button}
                    onFlip={() => void flip("crafts", craft, craft.name, button)}
                  />
                </div>
                {failure?.at === button && (
                  <div className="mt-2">
                    <Problem id={`${button}-problem`}>{failure.text}</Problem>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="studios-title" id="studios" className="mt-14">
        <h2 id="studios-title" tabIndex={-1} className="text-2xl">
          {t("admin.catalogue.studios.title")}
        </h2>
        <p className="mt-2 max-w-[68ch] text-muted">{t("admin.catalogue.studios.lead")}</p>
        {allWorkshops.length === 0 ? (
          <p className="mt-5 text-muted">{t("admin.catalogue.studios.none")}</p>
        ) : (
          <ul className="mt-5 divide-y divide-[var(--line)] border-y border-line">
            {allWorkshops.map((studio) => {
              const button = `studio-${studio.slug}`;
              return (
                <li key={studio.slug} className="py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                    <div className="min-w-0">
                      <p className="font-semibold leading-snug">
                        {studio.is_published ? (
                          <Link href={`/workshops/${studio.slug}`} className="underline-offset-4 hover:underline">
                            <bdi>{studio.title}</bdi>
                          </Link>
                        ) : (
                          <bdi>{studio.title}</bdi>
                        )}
                      </p>
                      <p className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                        {studio.from_recording && <span>{t("admin.catalogue.studios.fromRecording")}</span>}
                        {studio.sessions === 0 ? (
                          <span>{t("admin.catalogue.studios.untried")}</span>
                        ) : (
                          <>
                            <span>{t("admin.catalogue.studios.sessions", { n: studio.sessions })}</span>
                            <span>{t("admin.catalogue.studios.passed", { n: studio.passed })}</span>
                          </>
                        )}
                      </p>
                    </div>
                    <Switch
                      id={button}
                      open={studio.is_published}
                      state={t(studio.is_published ? "admin.catalogue.studios.open" : "admin.catalogue.studios.closed")}
                      action={t(
                        studio.is_published ? "admin.catalogue.studios.close" : "admin.catalogue.studios.reopen",
                      )}
                      label={t(
                        studio.is_published ? "admin.catalogue.studios.closeOf" : "admin.catalogue.studios.reopenOf",
                        { name: studio.title },
                      )}
                      busy={busy === button}
                      onFlip={() => void flip("workshops", studio, studio.title, button)}
                    />
                  </div>
                  {failure?.at === button && (
                    <div className="mt-2">
                      <Problem id={`${button}-problem`}>{failure.text}</Problem>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}

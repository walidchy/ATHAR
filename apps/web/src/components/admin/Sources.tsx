"use client";

import { useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { ArrowUpRight, Ban, Hourglass } from "lucide-react";
import { AddReference } from "@/components/admin/AddReference";
import { FindFilm } from "@/components/admin/FindFilm";
import { Confirm, Field, Problem, useAsking, useTrouble } from "@/components/form";
import { useToast } from "@/components/Providers";
import { useT } from "@/i18n/client";
import {
  findSources,
  fromFiles,
  isFilm,
  isRecording,
  lostFirst,
  nameOfSource,
  rightsEffect,
  rightsFor,
  SOURCE_KINDS,
  type CraftName,
  type Rights,
  type SourceKind,
  type SourceRow,
} from "@/lib/admin";
import { api, ApiError, useApi } from "@/lib/api";
import { clock, formatDate, listOf } from "@/lib/format";

/** What a holder can allow beyond keeping the recording, in the order the statement asks it. */
const PERMISSIONS = [
  ["allow_processing", "processing"],
  ["allow_publication", "publication"],
  ["allow_training", "training"],
] as const;

/** Films made the list long: it opens on what is new, and a search finds the rest. */
const FIRST = 20;

/**
 * Every source with what may be done with it. A status is changed in place, with what the
 * change does at once said before it is made; a deletion is asked twice.
 */
export function Sources({ initial, crafts }: { initial: SourceRow[]; crafts: CraftName[] }) {
  const { t, locale } = useT();
  const toast = useToast();
  const trouble = useTrouble();
  const { data, reload } = useApi<SourceRow[]>("/admin/sources", initial);
  const all = data ?? initial;
  const [kind, setKind] = useState<SourceKind | "">("");
  const [query, setQuery] = useState("");
  const [whole, setWhole] = useState(false);
  const craftName = useMemo(() => new Map(crafts.map((craft) => [craft.slug, craft.name])), [crafts]);
  const filmed = useMemo(() => new Set(all.filter(isFilm).map((source) => source.craft)), [all]);
  const shown = findSources(kind ? all.filter((source) => source.kind === kind) : lostFirst(all), query, (slug) =>
    craftName.get(slug),
  );

  const { asking, ask, close } = useAsking<string>();
  const [next, setNext] = useState<Rights>("EMBED_ONLY");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  /** The row that held the keyboard is gone or changed under it: the count above the list takes it. */
  const behind = async () => {
    close(true);
    toast(t("admin.sources.behind"), "warn");
    await reload();
    document.getElementById("sources-count")?.focus();
  };

  const change = async (source: SourceRow) => {
    if (busy) return;
    if (next === source.rights_status) return close();
    setBusy(true);
    setFailure("");
    try {
      await api.patch(`/admin/sources/${source.id}`, { rights_status: next });
      await reload();
      close();
      toast(t("admin.sources.rightsChanged", { title: nameOfSource(source) }));
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) await behind();
      else setFailure(trouble(error, { 409: t("admin.sources.fromFiles"), 422: t("admin.sources.rightsRefused") }));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (source: SourceRow) => {
    if (busy) return;
    setBusy(true);
    setFailure("");
    try {
      await api.del(`/admin/sources/${source.id}`);
      close(true);
      toast(t("admin.sources.removed", { title: nameOfSource(source) }));
      await reload();
      document.getElementById("sources-count")?.focus();
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) await behind();
      else setFailure(trouble(error, { 409: t("admin.sources.fromFiles") }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pt-8">
      {asking === "add" ? (
        <AddReference
          crafts={crafts}
          onCancel={() => close()}
          onAdded={async (title, craft) => {
            await reload();
            close();
            toast(t("admin.sources.add.done", { title, craft: craftName.get(craft) ?? craft }));
          }}
        />
      ) : asking === "find" ? (
        <FindFilm
          crafts={crafts}
          filmed={filmed}
          onClose={() => close()}
          onAdded={async (craft) => {
            toast(t("admin.sources.find.done", { craft: craftName.get(craft) ?? craft }));
            await reload();
          }}
        />
      ) : (
        <div className="flex flex-wrap gap-3">
          <button type="button" id="find-open" className="btn btn-env" onClick={() => ask("find", "find-open")}>
            {t("admin.sources.find.open")}
          </button>
          <button type="button" id="add-open" className="btn btn-ghost" onClick={() => ask("add", "add-open")}>
            {t("admin.sources.add.open")}
          </button>
        </div>
      )}

      <div className="mt-10 flex flex-wrap items-end gap-x-6 gap-y-3">
        <div className="w-full max-w-[22rem]">
          <label className="label" htmlFor="sources-find">
            {t("admin.sources.findOne")}
          </label>
          <input
            id="sources-find"
            type="search"
            className="field"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoComplete="off"
            dir="auto"
          />
        </div>
        <div>
          <label className="label" htmlFor="sources-kind">
            {t("admin.sources.filter")}
          </label>
          <select
            id="sources-kind"
            className="field"
            value={kind}
            onChange={(event) => setKind(event.target.value as SourceKind | "")}
          >
            <option value="">{t("admin.sources.everyKind")}</option>
            {SOURCE_KINDS.map((name) => (
              <option key={name} value={name}>
                {t(`admin.kind.${name}`)}
              </option>
            ))}
          </select>
        </div>
      </div>
      <p id="sources-count" tabIndex={-1} role="status" className="mt-5 text-muted">
        {shown.length === 0 ? t("admin.sources.none") : t("admin.sources.count", { n: shown.length })}
      </p>

      <ul className="mt-3 divide-y divide-line border-y border-line empty:hidden">
        {(whole ? shown : shown.slice(0, FIRST)).map((source) => {
          const held = fromFiles(source);
          const title = nameOfSource(source);
          const allowed = PERMISSIONS.filter(([flag]) => source[flag]).map(([, name]) =>
            t(`admin.sources.may.${name}`),
          );
          const effect = rightsEffect(source.kind, next);
          const Sign =
            source.rights_status === "RESTRICTED" ? Ban : source.rights_status === "REVIEW_REQUIRED" ? Hourglass : null;
          return (
            <li key={source.id} id={`source-${source.id}`} tabIndex={-1} className="py-5 outline-none">
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
                <p className="min-w-0 flex-1 basis-60 text-lg font-semibold leading-snug">
                  <bdi>{title}</bdi>
                </p>
                <span
                  className="chip"
                  style={
                    source.rights_status === "RESTRICTED"
                      ? { borderColor: "var(--warn)", color: "var(--warn)" }
                      : undefined
                  }
                >
                  {Sign && <Sign size={13} aria-hidden="true" />}
                  {t(`admin.rights.name.${source.rights_status}`)}
                </span>
              </div>
              {source.title && source.title !== title && (
                <p className="mt-0.5 text-sm">
                  <bdi>{source.title}</bdi>
                </p>
              )}
              <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                <span>{t(`admin.kind.${source.kind}`)}</span>
                <span>{t("admin.sources.by", { name: source.creator })}</span>
                {source.kind === "youtube" && Boolean(source.duration_seconds) && (
                  <span className="tabular-nums">{clock(source.duration_seconds ?? 0)}</span>
                )}
                <span>
                  {source.craft
                    ? t("admin.sources.beside", { craft: craftName.get(source.craft) ?? source.craft })
                    : t("admin.sources.craftless")}
                </span>
                <span>{t("admin.sources.added", { date: formatDate(source.created_at, locale) })}</span>
              </p>
              {source.kind === "youtube" &&
                (source.available ? (
                  <p className="mt-1 text-sm text-muted">
                    {source.checked_at
                      ? t("admin.sources.film.checked", { date: formatDate(source.checked_at, locale) })
                      : t("admin.sources.film.unchecked")}
                  </p>
                ) : (
                  <p className="mt-1 text-sm font-semibold text-warn">{t("admin.sources.film.gone")}</p>
                ))}
              {isRecording(source) && (
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-ui">
                  <span>
                    {allowed.length
                      ? t("admin.sources.allowed", { list: listOf(allowed, locale) })
                      : t("admin.sources.allowedNothing")}
                  </span>
                  <span className="text-muted">{t(`admin.sources.reviewed.${source.review_status}`)}</span>
                  {source.is_fixture && <span className="text-muted">{t("admin.sources.sample")}</span>}
                </p>
              )}

              {asking === `rights:${source.id}` ? (
                <div className="mt-4">
                  <Confirm
                    id="rights"
                    tone={effect === "none" ? "calm" : "warn"}
                    title={t("admin.sources.rightsTitle", { title })}
                    yes={t("admin.sources.saveRights")}
                    no={t("admin.sources.keepRights")}
                    busy={busy}
                    first="rights-status"
                    onYes={() => void change(source)}
                    onNo={() => close()}
                  >
                    <div className="grid gap-3">
                      <Field id="rights-status" label={t("admin.sources.status")} help={t(`admin.rights.says.${next}`)}>
                        <select
                          id="rights-status"
                          className="field"
                          value={next}
                          onChange={(event) => setNext(event.target.value as Rights)}
                          aria-describedby="rights-status-help rights-effect"
                        >
                          {rightsFor(source.kind).map((status) => (
                            <option key={status} value={status}>
                              {t(`admin.rights.name.${status}`)}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <p id="rights-effect" className={effect === "none" ? "text-muted" : "font-medium"}>
                        {effect === "none" ? t("admin.sources.holderDecides") : t(`admin.sources.effect.${effect}`)}
                      </p>
                      <Problem id="rights-problem">{failure}</Problem>
                    </div>
                  </Confirm>
                </div>
              ) : asking === `remove:${source.id}` ? (
                <div className="mt-4">
                  <Confirm
                    id="remove"
                    title={t("admin.sources.removeTitle", { title })}
                    body={t(`admin.sources.removeBody.${isRecording(source) ? "recording" : "link"}`)}
                    yes={t("admin.sources.removeYes")}
                    no={t("admin.sources.removeNo")}
                    busy={busy}
                    onYes={() => void remove(source)}
                    onNo={() => close()}
                  >
                    <Problem id="remove-problem">{failure}</Problem>
                  </Confirm>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
                  {/^https?:\/\//i.test(source.url) && (
                    <a href={source.url} target="_blank" rel="noreferrer noopener" className="link text-sm">
                      {t("admin.sources.address")}
                      <ArrowUpRight size={15} aria-hidden="true" className="ms-1 rtl:-scale-x-100" />
                      <span className="sr-only">({t("state.newTab")})</span>
                    </a>
                  )}
                  {held ? (
                    <p className="text-sm text-muted">{t("admin.sources.fromFiles")}</p>
                  ) : (
                    <>
                      <button
                        type="button"
                        id={`rights-${source.id}`}
                        className="btn btn-ghost btn-sm"
                        aria-label={t("admin.sources.changeRightsOf", { title })}
                        onClick={() => {
                          setNext(source.rights_status);
                          setFailure("");
                          ask(`rights:${source.id}`, `rights-${source.id}`);
                        }}
                      >
                        {t("admin.sources.changeRights")}
                      </button>
                      <button
                        type="button"
                        id={`remove-${source.id}`}
                        className="btn btn-ghost btn-sm"
                        aria-label={t("admin.sources.removeOf", { title })}
                        onClick={() => {
                          setFailure("");
                          ask(`remove:${source.id}`, `remove-${source.id}`);
                        }}
                      >
                        {t("admin.sources.remove")}
                      </button>
                    </>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {!whole && shown.length > FIRST && (
        <button
          type="button"
          className="btn btn-ghost mt-6"
          onClick={() => {
            // the button goes with the click: the keyboard goes on to the first row it brought
            flushSync(() => setWhole(true));
            document.getElementById(`source-${shown[FIRST].id}`)?.focus();
          }}
        >
          {t("admin.sources.more", { n: shown.length - FIRST })}
        </button>
      )}
    </div>
  );
}

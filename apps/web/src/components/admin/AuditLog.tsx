"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Problem, useTrouble } from "@/components/form";
import { useT } from "@/i18n/client";
import {
  AUDIT_AREAS,
  AUDIT_MAX,
  AUDIT_STEP,
  auditPath,
  detailPairs,
  type AuditArea,
  type AuditEntry,
} from "@/lib/admin";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";

/**
 * What was done on this install, the latest first. The list is narrowed to one kind of action by
 * the server, and reaches further back a hundred entries at a time.
 */
export function AuditLog({ initial }: { initial: AuditEntry[] }) {
  const { t, tx, locale } = useT();
  const trouble = useTrouble();
  const [entries, setEntries] = useState(initial);
  const [area, setArea] = useState<AuditArea | "">("");
  const [limit, setLimit] = useState<number>(AUDIT_STEP);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  /** only the answer to the latest request is kept, whatever order they come back in */
  const latest = useRef(0);

  const read = async (nextArea: AuditArea | "", nextLimit: number): Promise<AuditEntry[] | null> => {
    const ticket = ++latest.current;
    setBusy(true);
    setFailure("");
    try {
      const rows = await api.get<AuditEntry[]>(auditPath(nextArea, nextLimit));
      if (ticket !== latest.current) return null;
      setEntries(rows);
      setArea(nextArea);
      setLimit(nextLimit);
      return rows;
    } catch (error) {
      if (ticket === latest.current) setFailure(trouble(error));
      return null;
    } finally {
      if (ticket === latest.current) setBusy(false);
    }
  };

  const older = async () => {
    if (busy) return;
    const wanted = Math.min(limit + AUDIT_STEP, AUDIT_MAX);
    const rows = await read(area, wanted);
    // the button leaves once there is nothing older to show: the count above the list takes the keyboard
    if (rows && (rows.length < wanted || wanted >= AUDIT_MAX)) document.getElementById("audit-count")?.focus();
  };

  const more = entries.length >= limit && limit < AUDIT_MAX;

  return (
    <div className="pt-8">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <p id="audit-count" tabIndex={-1} role="status" className="text-muted">
          {entries.length === 0
            ? t("admin.audit.none")
            : t(entries.length < limit ? "admin.audit.whole" : "admin.audit.count", { n: entries.length })}
        </p>
        <div>
          <label className="label" htmlFor="audit-area">
            {t("admin.audit.filter")}
          </label>
          <select
            id="audit-area"
            className="field field-sm"
            value={area}
            onChange={(event) => void read(event.target.value as AuditArea | "", AUDIT_STEP)}
          >
            <option value="">{t("admin.audit.all")}</option>
            {AUDIT_AREAS.map((name) => (
              <option key={name} value={name}>
                {t(`admin.audit.area.${name}`)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <ul className="mt-3 divide-y divide-[var(--line)] border-y border-line empty:hidden">
        {entries.map((entry) => (
          <li key={entry.id} className="py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <p className="flex min-w-0 flex-wrap items-baseline gap-x-3">
                <span className="font-medium">
                  {tx(`admin.audit.action.${entry.action}`, "") || <bdi dir="ltr">{entry.action}</bdi>}
                </span>
                {/* someone acting on their own account is already named below */}
                {entry.subject && entry.subject !== entry.actor && (
                  <bdi className="[overflow-wrap:anywhere]">{entry.subject}</bdi>
                )}
              </p>
              <p className="shrink-0 text-sm tabular-nums text-muted">{formatDate(entry.at, locale, true)}</p>
            </div>
            <p className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {entry.actor ? <bdi dir="ltr">{entry.actor}</bdi> : t("admin.audit.nobody")}
              </span>
              {detailPairs(entry.details).map(([key, value]) => (
                <span key={key} className="min-w-0 [overflow-wrap:anywhere]">
                  <bdi dir="ltr">
                    {key}: {value}
                  </bdi>
                </span>
              ))}
              {entry.entity_type === "course" && entry.entity_id && (
                <Link href={`/review/${entry.entity_id}`} className="link font-medium">
                  {t("admin.audit.desk")}
                </Link>
              )}
            </p>
          </li>
        ))}
      </ul>

      {failure && (
        <div className="mt-4 max-w-[34rem]">
          <Problem id="audit-problem">{failure}</Problem>
        </div>
      )}
      {more ? (
        <button
          type="button"
          className="btn btn-ghost mt-5"
          aria-disabled={busy || undefined}
          onClick={() => void older()}
        >
          {t("admin.audit.more")}
        </button>
      ) : (
        entries.length >= AUDIT_MAX && <p className="mt-5 text-sm text-muted">{t("admin.audit.end")}</p>
      )}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Check, Hammer, X } from "lucide-react";
import { useToast } from "@/components/Providers";
import { PieceThumb, hasThumb } from "@/components/space/PieceThumb";
import { Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { LoomRef } from "@/lib/kept";
import type { KeptPiece } from "@/lib/space";

/**
 * The pieces a learner kept from a bench. Each can be shown on their public page or taken off it, and deleted.
 * `pageOn` says whether that public page is switched on at all: a piece marked public is seen by nobody until it is.
 */
export function KeptPieces({
  initial,
  looms,
  pageOn,
}: {
  initial: KeptPiece[];
  looms: Record<string, LoomRef>;
  pageOn: boolean;
}) {
  const { t, locale } = useT();
  const toast = useToast();
  const [pieces, setPieces] = useState(initial);
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const triggers = useRef<Record<string, HTMLButtonElement | null>>({});

  const share = async (piece: KeptPiece, shown: boolean) => {
    const put = (value: boolean) =>
      setPieces((all) => all.map((p) => (p.id === piece.id ? { ...p, is_public: value } : p)));
    put(shown); // the box answers at once; it goes back if the server says no
    setBusy(piece.id);
    try {
      await api.patch(`/projects/${piece.id}`, { is_public: shown });
      toast(t(shown ? "space.kept.nowPublic" : "space.kept.nowPrivate"));
    } catch {
      put(!shown);
      toast(t("state.failed"), "warn");
    } finally {
      setBusy(null);
    }
  };
  const remove = async (piece: KeptPiece) => {
    setBusy(piece.id);
    try {
      await api.del(`/projects/${piece.id}`);
      setPieces((all) => all.filter((p) => p.id !== piece.id));
      toast(t("space.kept.removed"));
      list.current?.focus(); // the row is gone: the keyboard stays in the list it was in
    } catch {
      toast(t("state.failed"), "warn");
    } finally {
      setBusy(null);
      setAsking(null);
    }
  };
  const cancel = (id: string) => {
    setAsking(null);
    requestAnimationFrame(() => triggers.current[id]?.focus());
  };

  if (pieces.length === 0) {
    return (
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <p className="max-w-[52ch] text-muted">{t("space.kept.empty")}</p>
        <Link href="/workshops" className="btn btn-ghost btn-sm">
          {t("space.kept.studios")}
        </Link>
      </div>
    );
  }

  return (
    <div>
      {!pageOn && pieces.some((p) => p.is_public) && (
        <div className="mb-5">
          <Notice
            action={
              <Link href="/profile#public" className="btn btn-ghost btn-sm">
                {t("space.kept.pageOn")}
              </Link>
            }
          >
            {t("space.kept.pageOff")}
          </Notice>
        </div>
      )}
      <ul ref={list} tabIndex={-1} className="divide-y divide-[var(--line)] border-y border-line outline-none">
        {pieces.map((piece) => {
          const drawn = hasThumb(piece, looms);
          return (
            <li
              key={piece.id}
              className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-5 gap-y-3 py-5 sm:grid-cols-[7rem_minmax(0,1fr)]"
            >
              <div className="aspect-square w-full self-start overflow-hidden border border-line">
                {drawn ? (
                  <PieceThumb
                    piece={piece}
                    looms={looms}
                    label={t("space.kept.picture", { title: piece.title })}
                    className="h-full w-full"
                  />
                ) : (
                  <div className="grid h-full w-full place-items-center border border-dashed border-line text-muted">
                    <Hammer size={22} aria-hidden="true" />
                  </div>
                )}
              </div>
              <div className="min-w-0">
                {/* a title is whatever its maker typed, in any script: it keeps its own direction and its place in the row */}
                <h3 className="text-lg">
                  <bdi>{piece.title}</bdi>
                </h3>
                <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-muted">
                  <bdi>{piece.bench}</bdi>
                  <bdi>{piece.exercise}</bdi>
                  {!drawn && <span>{t("space.kept.noPicture")}</span>}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    {piece.passed ? <Check size={15} aria-hidden="true" /> : <X size={15} aria-hidden="true" />}
                    {t(piece.passed ? "space.kept.passed" : "space.kept.notPassed")}
                  </span>
                  <span className="tabular-nums">{t("space.kept.score", { score: Math.round(piece.score) })}</span>
                  <span className="text-muted">
                    {t("space.kept.keptOn", { date: formatDate(piece.updated_at, locale) })}
                  </span>
                </p>
                {asking === piece.id ? (
                  <div
                    role="group"
                    aria-label={t("space.kept.remove")}
                    className="mt-4 flex flex-wrap items-center gap-3"
                  >
                    <p className="text-sm font-medium">
                      {t("space.kept.removeAsk", { title: `\u2068${piece.title}\u2069` })}
                    </p>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ background: "var(--warn)", color: "var(--bg)" }}
                      disabled={busy === piece.id}
                      onClick={() => remove(piece)}
                    >
                      {t("action.delete")}
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" autoFocus onClick={() => cancel(piece.id)}>
                      {t("action.cancel")}
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-[var(--env-accent)]"
                        checked={piece.is_public}
                        disabled={busy === piece.id}
                        onChange={(e) => share(piece, e.target.checked)}
                      />
                      {t("space.kept.show")}
                    </label>
                    <Link
                      href={`/workshops/${piece.workshop}?challenge=${encodeURIComponent(piece.challenge_id)}`}
                      className="font-medium underline underline-offset-4"
                    >
                      {t("space.kept.again")}
                    </Link>
                    <button
                      type="button"
                      ref={(el) => {
                        triggers.current[piece.id] = el;
                      }}
                      className="font-medium text-[var(--warn)] underline underline-offset-4"
                      onClick={() => setAsking(piece.id)}
                    >
                      {t("space.kept.remove")}
                    </button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

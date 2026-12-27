"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, X } from "lucide-react";
import { AskInRow, handOver, useAsking } from "@/components/form";
import { useToast } from "@/components/Providers";
import { isDrawn, PieceThumb } from "@/components/space/PieceThumb";
import { Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import { api } from "@/lib/api";
import { apart, formatDate } from "@/lib/format";
import { useServed } from "@/lib/fresh";
import type { PieceLooks } from "@/lib/pieces";
import type { KeptPiece } from "@/lib/space";

/**
 * The pieces a learner kept from a bench. Each can be shown on their public page or taken off it, and deleted.
 * `pageOn` says whether that public page is switched on at all: a piece marked public is seen by nobody until it is.
 */
export function KeptPieces({ initial, looks, pageOn }: { initial: KeptPiece[]; looks: PieceLooks; pageOn: boolean }) {
  const { t, locale } = useT();
  const toast = useToast();
  const [pieces, setPieces] = useServed(initial);
  const { asking, ask, close } = useAsking<string>();
  const [busy, setBusy] = useState<string | null>(null);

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
      handOver("kept-rows"); // the row goes: the keyboard stays where it was, in the list or in what replaces it
      setPieces((all) => all.filter((p) => p.id !== piece.id));
      close(true);
      toast(t("space.kept.removed"));
    } catch {
      toast(t("state.failed"), "warn");
      close();
    } finally {
      setBusy(null);
    }
  };

  if (pieces.length === 0) {
    return (
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <p id="kept-rows" tabIndex={-1} className="max-w-[52ch] text-muted outline-none">
          {t("space.kept.empty")}
        </p>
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
      <ul id="kept-rows" tabIndex={-1} className="divide-y divide-line border-y border-line outline-none">
        {pieces.map((piece) => {
          return (
            <li
              key={piece.id}
              className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-5 gap-y-3 py-5 sm:grid-cols-[7rem_minmax(0,1fr)]"
            >
              <div className="aspect-square w-full self-start overflow-hidden border border-line">
                <PieceThumb
                  piece={piece}
                  looks={looks}
                  label={t("space.kept.picture", { title: piece.title })}
                  className="h-full w-full"
                />
              </div>
              <div className="min-w-0">
                {/* a title is whatever its maker typed, in any script: it keeps its own direction and its place in the row */}
                <h3 className="text-lg">
                  <bdi>{piece.title}</bdi>
                </h3>
                <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-muted">
                  <bdi>{piece.bench}</bdi>
                  <bdi>{piece.exercise}</bdi>
                  {!isDrawn(piece, looks) && <span>{t("space.kept.noPicture")}</span>}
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
                  <div className="mt-4">
                    <AskInRow
                      question={t("space.kept.removeAsk", { title: apart(piece.title) })}
                      yes={t("action.delete")}
                      busy={busy === piece.id}
                      onYes={() => void remove(piece)}
                      onNo={() => close()}
                    />
                  </div>
                ) : (
                  <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-env"
                        checked={piece.is_public}
                        aria-disabled={busy === piece.id || undefined}
                        onChange={(e) => busy !== piece.id && share(piece, e.target.checked)}
                      />
                      {t("space.kept.show")}
                    </label>
                    <Link
                      href={`/workshops/${piece.workshop}?challenge=${encodeURIComponent(piece.challenge_id)}`}
                      className="link"
                    >
                      {t("space.kept.again")}
                    </Link>
                    <button
                      type="button"
                      id={`remove-${piece.id}`}
                      className="link text-warn"
                      onClick={() => ask(piece.id, `remove-${piece.id}`)}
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

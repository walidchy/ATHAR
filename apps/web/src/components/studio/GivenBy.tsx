"use client";

import { GestureFrieze } from "@/components/studio/GestureFrieze";
import { useT } from "@/i18n/client";
import { apart, number } from "@/lib/format";
import type { Asked } from "@/lib/gesture";
import { tongue } from "@/lib/learn";
import type { Given } from "@/lib/studio";

/** Whose gesture an exercise follows: their words, their name if they gave one, and what their hand did. */
export function GivenBy({ given, asked }: { given: Given; asked: Asked }) {
  const { t, locale } = useT();
  return (
    <figure className="border-t border-line pt-5">
      <figcaption>
        <p className="eyebrow">{t(given.sample ? "studio.given.sampleTitle" : "studio.given.title")}</p>
        {given.note && (
          <p className="mt-2 text-ui">
            <q {...tongue(given.language, locale)}>{given.note}</q>
          </p>
        )}
        {/* a sample without a name has no practitioner behind it who chose anything */}
        {(given.maker || !given.sample) && (
          <p className="mt-1.5 text-sm text-muted">
            {given.maker ? t("studio.given.by", { name: apart(given.maker) }) : t("studio.given.unnamed")}
          </p>
        )}
        {given.sample && <p className="mt-1.5 text-sm">{t("studio.given.sample")}</p>}
      </figcaption>
      <p className="mt-4 text-sm font-semibold">{t("studio.given.did")}</p>
      <div className="mt-2" dir="ltr">
        <GestureFrieze strokes={given.strokes} asked={{ ...asked, count: given.strokes.length }} />
      </div>
      <p className="mt-2 flex flex-wrap gap-x-4 text-xs tabular-nums text-muted">
        <span>{t("studio.gesture.pace", { n: number(60_000 / given.beat, locale) })}</span>
        <span>
          {t(asked.way === "round" ? "studio.gesture.radius" : "studio.gesture.length", {
            n: number(given.length, locale, 1),
          })}
        </span>
      </p>
    </figure>
  );
}

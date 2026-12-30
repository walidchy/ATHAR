import type { Locale, Vars } from "@/i18n";
import type { Key } from "@/i18n/messages";
import type { Place } from "@/lib/beside";
import { capital, cx, listOf } from "@/lib/format";

/**
 * What a learner compares places by: the languages, the rhythm, the money, and whether a place is left. It is given
 * its words, so that a page drawn on the server shows it without sending them to the browser.
 */
export function PlaceFacts({
  place,
  t,
  locale,
  onDark = false,
  className,
}: {
  place: Place;
  t: (key: Key, vars?: Vars) => string;
  locale: Locale;
  /** on the dark face of a workshop, at the head of the place's own page */
  onDark?: boolean;
  className?: string;
}) {
  const spoken = place.languages.map((code) => t(`tongue.${code}`));
  const free = onDark ? "font-semibold text-ivory" : "font-semibold text-envtext";
  return (
    <ul className={cx("flex flex-wrap gap-x-4 gap-y-1 text-sm", onDark ? "text-ivory/85" : "text-muted", className)}>
      <li>{capital(listOf(spoken, locale))}</li>
      <li>
        <bdi>{place.rhythm}</bdi>
      </li>
      <li>{t(`beside.place.pay.${place.pay}`)}</li>
      <li className={place.left ? free : undefined}>
        {place.left ? t("beside.place.left", { n: place.left, of: place.places }) : t("beside.place.full")}
      </li>
    </ul>
  );
}

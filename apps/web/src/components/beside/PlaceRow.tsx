import Link from "next/link";
import { PlaceFacts } from "@/components/beside/PlaceFacts";
import { envVars } from "@/components/ui";
import { placeHref, type Place } from "@/lib/beside";
import { tongue } from "@/lib/learn";
import { getI18n } from "@/lib/server";

/**
 * A place in a list: who teaches, where, what, and what a learner compares places by. `named` puts the craft above the
 * name, where places of several crafts stand together.
 */
export async function PlaceRow({ place, named = false }: { place: Place; named?: boolean }) {
  const { t, locale } = await getI18n();
  return (
    <li
      className="env opened grid gap-x-10 gap-y-3 py-6 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]"
      style={envVars(place.environment)}
    >
      <div>
        {named && <p className="mb-1 text-sm font-semibold text-envtext">{place.craft.name}</p>}
        <h3 className="text-2xl">
          <Link href={placeHref(place.id)} className="opens link-name">
            <bdi>{place.maker}</bdi>
          </Link>
        </h3>
        <p className="mt-1 text-muted">
          <bdi>{place.city}</bdi>
        </p>
      </div>
      <div>
        <p className="line-clamp-3 max-w-[68ch]" {...tongue(place.language, locale)}>
          {place.teaches}
        </p>
        <PlaceFacts place={place} t={t} locale={locale} className="mt-3" />
        {place.is_sample && <p className="mt-2 text-sm text-muted">{t("beside.place.sample")}</p>}
      </div>
    </li>
  );
}

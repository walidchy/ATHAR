import Link from "next/link";
import { PlaceRow } from "@/components/beside/PlaceRow";
import { Section } from "@/components/world/parts";
import type { Place } from "@/lib/beside";
import { getI18n } from "@/lib/server";
import type { World } from "@/lib/types";

/** How many places a craft shows on its own page. The others are one link away. */
const SHOWN = 3;

/**
 * The workshops where this craft is learned beside somebody who practises it. A craft with no place says nothing here:
 * the band that closes its page asks for one.
 */
export async function BesideHere({ world, places }: { world: World; places: readonly Place[] }) {
  const { t } = await getI18n();
  if (places.length === 0) return null;
  return (
    <Section
      id="beside"
      title={t("world.beside")}
      body={t("world.besideBody")}
      action={
        <Link href={`/apprenticeships?craft=${world.slug}`} className="link text-envtext">
          {t("world.besideAll")}
        </Link>
      }
    >
      <ul className="mt-7 divide-y divide-line border-y border-line">
        {places.slice(0, SHOWN).map((place) => (
          <PlaceRow key={place.id} place={place} />
        ))}
      </ul>
    </Section>
  );
}

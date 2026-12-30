import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/DocPage";
import { Keys } from "@/components/Keys";
import { KEYS } from "@/lib/keys";
import { getI18n } from "@/lib/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("pages.accessibility.title"), description: t("pages.accessibility.lead") };
}

const BUILT = ["keyboard", "benches", "hand", "words", "colour", "motion", "forms", "transcript"] as const;
const PLACES = ["everywhere", "studio", "zellige", "loom", "player"] as const;
const GAPS = ["audit", "reader", "bench", "gesture", "films", "captions", "phone"] as const;

/** Every line here was checked on the site itself. One that stops being true has to leave this page. */
export default async function AccessibilityPage() {
  const { t } = await getI18n();
  return (
    <DocPage
      group="rules"
      path="/accessibility"
      title={t("pages.accessibility.title")}
      lead={t("pages.accessibility.lead")}
    >
      <h2>{t("pages.accessibility.built.title")}</h2>
      <ul>
        {BUILT.map((what) => (
          <li key={what}>{t(`pages.accessibility.built.${what}`)}</li>
        ))}
      </ul>

      <h2 id="keys">{t("pages.accessibility.key.title")}</h2>
      <div className="mt-5 grid gap-x-10 gap-y-8 sm:grid-cols-2">
        {PLACES.map((place) => (
          <section key={place} className="text-ui">
            <h3 className="mb-3 text-lg">{t(`pages.accessibility.key.${place}`)}</h3>
            <Keys rows={KEYS[place]} t={t} />
          </section>
        ))}
      </div>

      <h2>{t("pages.accessibility.checked.title")}</h2>
      <p>{t("pages.accessibility.checked.sweep")}</p>
      <p>{t("pages.accessibility.checked.hands")}</p>
      <p>{t("pages.accessibility.checked.target")}</p>

      <h2>{t("pages.accessibility.gaps.title")}</h2>
      <ul>
        {GAPS.map((what) => (
          <li key={what}>{t(`pages.accessibility.gaps.${what}`)}</li>
        ))}
      </ul>

      <h2>{t("pages.accessibility.tell.title")}</h2>
      <p>{t("pages.accessibility.tell.body")}</p>
      <p>
        <Link href="/contact">{t("pages.accessibility.tell.open")}</Link>
      </p>
    </DocPage>
  );
}

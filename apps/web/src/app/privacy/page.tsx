import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/DocPage";
import type { DoorOptions } from "@/lib/door";
import { PROJECT, YOUTUBE_RULES } from "@/lib/project";
import { getI18n, serverApi } from "@/lib/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("pages.privacy.title"), description: t("pages.privacy.lead") };
}

export default async function PrivacyPage() {
  const [{ t }, options] = await Promise.all([getI18n(), serverApi<DoorOptions>("/auth/options")]);
  return (
    <DocPage group="rules" path="/privacy" title={t("pages.privacy.title")} lead={t("pages.privacy.lead")}>
      <h2>{t("pages.privacy.kept.title")}</h2>
      <ul>
        <li>{t("pages.privacy.kept.account")}</li>
        <li>{t("pages.privacy.kept.profile")}</li>
        <li>{t("pages.privacy.kept.learning")}</li>
        <li>{t("pages.privacy.kept.mentor")}</li>
        <li>{t("pages.privacy.kept.recordings")}</li>
        <li>{t("pages.privacy.kept.mail")}</li>
        <li>{t("pages.privacy.kept.safety")}</li>
      </ul>

      <h2>{t("pages.privacy.not.title")}</h2>
      <p>{t("pages.privacy.not.body")}</p>

      <h2 id="camera">{t("pages.privacy.camera.title")}</h2>
      <p>{t("pages.privacy.camera.on")}</p>
      <p>{t("pages.privacy.camera.sent")}</p>
      <p>{t("pages.privacy.camera.bench")}</p>
      <p>{t("pages.privacy.camera.given")}</p>

      <h2 id="beside">{t("pages.privacy.beside.title")}</h2>
      <p>{t("pages.privacy.beside.place")}</p>
      <p>{t("pages.privacy.beside.request")}</p>
      <p>{t("pages.privacy.beside.notebook")}</p>
      <p>{t("pages.privacy.beside.report")}</p>

      <h2 id="films">{t("pages.privacy.films.title")}</h2>
      <p>{t("pages.privacy.films.service")}</p>
      <p>{t("pages.privacy.films.play")}</p>
      <p>
        <a href={YOUTUBE_RULES.privacy} target="_blank" rel="noopener noreferrer">
          {t("pages.privacy.films.google")}
          <span className="sr-only"> ({t("state.newTab")})</span>
        </a>
      </p>

      <h2>{t("pages.privacy.cookies.title")}</h2>
      <p>{t("pages.privacy.cookies.body")}</p>

      <h2 id="models">{t("pages.privacy.models.title")}</h2>
      {/* Said from what this install answers, never from what it is expected to be. */}
      <p>{t(`pages.privacy.models.${options ? (options.model ? "on" : "off") : "unknown"}`)}</p>
      <p>{t("pages.privacy.models.training")}</p>

      <h2>{t("pages.privacy.yours.title")}</h2>
      <p>{t("pages.privacy.yours.body")}</p>
      <p>
        <Link href="/profile">{t("pages.privacy.yours.open")}</Link>
      </p>

      <h2>{t("pages.privacy.law.title")}</h2>
      <p>{t("pages.privacy.law.body", { name: PROJECT.maintainer })}</p>
      <p>
        <Link href="/contact">{t("footer.contact")}</Link>
      </p>
    </DocPage>
  );
}

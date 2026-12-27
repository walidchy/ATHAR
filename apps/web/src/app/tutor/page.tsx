import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Offline } from "@/components/Offline";
import { MentorDesk } from "@/components/space/MentorDesk";
import { Words } from "@/i18n/Words";
import { signInHref } from "@/lib/door";
import { getI18n, serverApi, serverRead } from "@/lib/server";
import type { Profile, Talk } from "@/lib/space";
import type { Atlas } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.tutor"), robots: { index: false, follow: false } };
}

export default async function TutorPage({ searchParams }: { searchParams: Promise<{ craft?: string }> }) {
  const { craft } = await searchParams;
  const [{ t }, profile, talks, atlas] = await Promise.all([
    getI18n(),
    serverRead<Profile>("/users/me/profile", { asUser: true }),
    serverApi<Talk[]>("/tutor/conversations", { asUser: true }),
    serverApi<Atlas>("/atlas"),
  ]);
  if (profile.status === 401)
    redirect(signInHref(typeof craft === "string" ? `/tutor?craft=${encodeURIComponent(craft)}` : "/tutor"));
  if (!profile.data) return <Offline />;
  // a craft that is only named has nothing yet for the mentor to read first
  const crafts = (atlas?.crafts ?? [])
    .filter((craft) => craft.level !== "named")
    .map((craft) => ({ slug: craft.slug, name: craft.name, env: craft.environment }));
  const engine = !profile.data.mentor_uses_model ? "quotes" : profile.data.consent_ai_processing ? "model" : "declined";
  return (
    <Words of={["space", "learn"]}>
      <div className="wrap pb-16 pt-10 lg:pt-12">
        <header className="pb-8">
          <h1 className="text-[2.5rem]">{t("nav.tutor")}</h1>
          <p className="mt-3 max-w-[60ch] text-lg text-muted">{t("space.mentor.lead")}</p>
        </header>
        <MentorDesk
          initial={talks}
          crafts={crafts}
          first={crafts.some((each) => each.slug === craft) ? craft : undefined}
          engine={engine}
        />
      </div>
    </Words>
  );
}

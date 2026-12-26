import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Offline } from "@/components/Offline";
import { ProfileSpace } from "@/components/space/ProfileSpace";
import { Words } from "@/i18n/Words";
import { signInHref, type DoorOptions } from "@/lib/door";
import { getI18n, serverApi, serverRead } from "@/lib/server";
import type { Profile, SessionRow } from "@/lib/space";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.profile"), robots: { index: false, follow: false } };
}

export default async function ProfilePage() {
  const [{ t }, profile, sessions, door] = await Promise.all([
    getI18n(),
    serverRead<Profile>("/users/me/profile", { asUser: true }),
    serverApi<SessionRow[]>("/auth/sessions", { asUser: true }),
    serverApi<DoorOptions>("/auth/options"),
  ]);
  if (profile.status === 401) redirect(signInHref("/profile"));
  if (!profile.data) return <Offline />;
  return (
    <Words of={["space", "auth"]}>
      <div className="wrap pb-16 pt-10 lg:pt-12">
        <header className="pb-8">
          <h1 className="text-[2.5rem]">{t("nav.profile")}</h1>
          <p className="mt-3 max-w-[60ch] text-lg text-muted">{t("space.profile.lead")}</p>
        </header>
        <ProfileSpace initial={profile.data} sessions={sessions ?? []} mail={door?.mail ?? false} />
      </div>
    </Words>
  );
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DoorShell } from "@/components/door/DoorShell";
import { LoginForm } from "@/components/door/LoginForm";
import { Words } from "@/i18n/Words";
import { safeNext, type DoorOptions } from "@/lib/door";
import { getI18n, serverApi, serverUser } from "@/lib/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("auth.login.title"), robots: { index: false } };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const [{ t }, user, door] = await Promise.all([getI18n(), serverUser(), serverApi<DoorOptions>("/auth/options")]);
  if (user) redirect(next);
  return (
    <DoorShell title={t("auth.login.title")} lead={t("auth.login.lead")}>
      <Words of={["auth"]}>
        <LoginForm next={next} demo={door?.demo ?? []} />
      </Words>
    </DoorShell>
  );
}

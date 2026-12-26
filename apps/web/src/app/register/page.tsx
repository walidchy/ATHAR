import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DoorShell } from "@/components/door/DoorShell";
import { RegisterForm } from "@/components/door/RegisterForm";
import { Words } from "@/i18n/Words";
import { safeNext, type DoorOptions } from "@/lib/door";
import { getI18n, serverApi, serverUser } from "@/lib/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("auth.register.title"), description: t("auth.register.lead") };
}

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const [{ t }, user, door] = await Promise.all([getI18n(), serverUser(), serverApi<DoorOptions>("/auth/options")]);
  if (user) redirect(next);
  return (
    <DoorShell title={t("auth.register.title")} lead={t("auth.register.lead")}>
      <Words of={["auth"]}>
        <RegisterForm next={next} mail={Boolean(door?.mail)} />
      </Words>
    </DoorShell>
  );
}

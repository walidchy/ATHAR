import type { Metadata } from "next";
import { DoorShell } from "@/components/door/DoorShell";
import { ForgotForm } from "@/components/door/LinkForms";
import { Words } from "@/i18n/Words";
import type { DoorOptions } from "@/lib/door";
import { getI18n, serverApi } from "@/lib/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("auth.forgot.title"), robots: { index: false } };
}

export default async function ForgotPasswordPage() {
  const [{ t }, door] = await Promise.all([getI18n(), serverApi<DoorOptions>("/auth/options")]);
  return (
    <DoorShell title={t("auth.forgot.title")} lead={t("auth.forgot.lead")}>
      <Words of={["auth"]}>
        <ForgotForm mail={Boolean(door?.mail)} />
      </Words>
    </DoorShell>
  );
}

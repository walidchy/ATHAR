import type { Metadata } from "next";
import { DoorShell } from "@/components/door/DoorShell";
import { VerifyEmail } from "@/components/door/LinkForms";
import { Words } from "@/i18n/Words";
import type { DoorOptions } from "@/lib/door";
import { getI18n, serverApi } from "@/lib/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("auth.verify.title"), robots: { index: false }, referrer: "no-referrer" };
}

export default async function VerifyEmailPage() {
  const [{ t }, door] = await Promise.all([getI18n(), serverApi<DoorOptions>("/auth/options")]);
  return (
    <DoorShell title={t("auth.verify.title")}>
      <Words of={["auth"]}>
        <VerifyEmail mail={Boolean(door?.mail)} />
      </Words>
    </DoorShell>
  );
}

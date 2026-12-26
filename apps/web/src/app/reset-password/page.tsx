import type { Metadata } from "next";
import { DoorShell } from "@/components/door/DoorShell";
import { ResetForm } from "@/components/door/LinkForms";
import { Words } from "@/i18n/Words";
import { getI18n } from "@/lib/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  // the token travels after '#': the page itself never sees it, and neither should a referrer
  return { title: t("auth.reset.title"), robots: { index: false }, referrer: "no-referrer" };
}

export default async function ResetPasswordPage() {
  const { t } = await getI18n();
  return (
    <DoorShell title={t("auth.reset.title")} lead={t("auth.reset.lead")}>
      <Words of={["auth"]}>
        <ResetForm />
      </Words>
    </DoorShell>
  );
}

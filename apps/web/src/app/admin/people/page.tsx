import type { Metadata } from "next";
import { AdminPage, adminRead, adminTitle } from "@/components/admin/AdminPage";
import { People } from "@/components/admin/People";
import { Words } from "@/i18n/Words";
import type { Account } from "@/lib/admin";
import { getI18n } from "@/lib/server";

export const generateMetadata = (): Promise<Metadata> => adminTitle("people");

export default async function AdminPeoplePage() {
  const got = await adminRead<[Account[]]>("/admin/people", "/admin/users?limit=100");
  if (got.stop) return got.stop;
  const { t } = await getI18n();
  return (
    <AdminPage section="people" lead={t("admin.people.lead")}>
      <Words of={["admin"]}>
        <People initial={got.data[0]} />
      </Words>
    </AdminPage>
  );
}

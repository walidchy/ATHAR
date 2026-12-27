import type { Metadata } from "next";
import { AdminPage, adminRead, adminTitle } from "@/components/admin/AdminPage";
import { Sources } from "@/components/admin/Sources";
import { Words } from "@/i18n/Words";
import type { CraftRow, SourceRow } from "@/lib/admin";
import { getI18n } from "@/lib/server";

export const generateMetadata = (): Promise<Metadata> => adminTitle("sources");

export default async function AdminSourcesPage() {
  const got = await adminRead<[SourceRow[], CraftRow[]]>("/admin/sources", "/admin/sources", "/admin/crafts");
  if (got.stop) return got.stop;
  const [sources, crafts] = got.data;
  const { t } = await getI18n();
  return (
    <AdminPage section="sources" lead={t("admin.sources.lead")}>
      <Words of={["admin", "films"]}>
        <Sources initial={sources} crafts={crafts.map(({ slug, name, names }) => ({ slug, name, names }))} />
      </Words>
    </AdminPage>
  );
}

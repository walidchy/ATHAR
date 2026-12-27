import type { Metadata } from "next";
import { AdminPage, adminRead, adminTitle } from "@/components/admin/AdminPage";
import { KnowledgeDesk } from "@/components/admin/KnowledgeDesk";
import { Words } from "@/i18n/Words";
import type { Knowledge } from "@/lib/admin";
import { getI18n } from "@/lib/server";

export const generateMetadata = (): Promise<Metadata> => adminTitle("knowledge");

export default async function AdminKnowledgePage() {
  const got = await adminRead<[Knowledge]>("/admin/knowledge", "/admin/knowledge");
  if (got.stop) return got.stop;
  const { t } = await getI18n();
  return (
    <AdminPage section="knowledge" lead={t("admin.knowledge.lead")}>
      <Words of={["admin"]}>
        <KnowledgeDesk initial={got.data[0]} />
      </Words>
    </AdminPage>
  );
}

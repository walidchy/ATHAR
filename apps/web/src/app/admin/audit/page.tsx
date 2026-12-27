import type { Metadata } from "next";
import { AdminPage, adminRead, adminTitle } from "@/components/admin/AdminPage";
import { AuditLog } from "@/components/admin/AuditLog";
import { Words } from "@/i18n/Words";
import { AUDIT_STEP, auditPath, type AuditEntry } from "@/lib/admin";
import { getI18n } from "@/lib/server";

export const generateMetadata = (): Promise<Metadata> => adminTitle("audit");

export default async function AdminAuditPage() {
  const got = await adminRead<[AuditEntry[]]>("/admin/audit", auditPath("", AUDIT_STEP));
  if (got.stop) return got.stop;
  const { t } = await getI18n();
  return (
    <AdminPage section="audit" lead={t("admin.audit.lead")}>
      <Words of={["admin"]}>
        <AuditLog initial={got.data[0]} />
      </Words>
    </AdminPage>
  );
}

import type { Metadata } from "next";
import { AdminPage, adminRead, adminTitle } from "@/components/admin/AdminPage";
import { Jobs } from "@/components/admin/Jobs";
import { Words } from "@/i18n/Words";
import type { JobRow } from "@/lib/admin";
import { getI18n } from "@/lib/server";

export const generateMetadata = (): Promise<Metadata> => adminTitle("jobs");

export default async function AdminJobsPage() {
  const got = await adminRead<[JobRow[]]>("/admin/jobs", "/admin/jobs");
  if (got.stop) return got.stop;
  const { t } = await getI18n();
  return (
    <AdminPage section="jobs" lead={t("admin.jobs.lead")}>
      <Words of={["admin", "record"]}>
        <Jobs initial={got.data[0]} />
      </Words>
    </AdminPage>
  );
}

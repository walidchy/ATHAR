import type { Metadata } from "next";
import { AdminPage, adminRead, adminTitle } from "@/components/admin/AdminPage";
import { Catalogue } from "@/components/admin/Catalogue";
import { Words } from "@/i18n/Words";
import type { CourseRow, CraftRow, WorkshopRow } from "@/lib/admin";
import { getI18n } from "@/lib/server";

export const generateMetadata = (): Promise<Metadata> => adminTitle("catalogue");

export default async function AdminCataloguePage() {
  const got = await adminRead<[CourseRow[], CraftRow[], WorkshopRow[]]>(
    "/admin/catalogue",
    "/admin/courses",
    "/admin/crafts",
    "/admin/workshops",
  );
  if (got.stop) return got.stop;
  const [courses, crafts, workshops] = got.data;
  const { t } = await getI18n();
  return (
    <AdminPage section="catalogue" lead={t("admin.catalogue.lead")}>
      <Words of={["admin", "review"]}>
        <Catalogue courses={courses} crafts={crafts} workshops={workshops} />
      </Words>
    </AdminPage>
  );
}

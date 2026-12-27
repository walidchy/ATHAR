import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Offline } from "@/components/Offline";
import { NewRecording } from "@/components/record/NewRecording";
import { Crumbs } from "@/components/ui";
import { Words } from "@/i18n/Words";
import type { FormInfo } from "@/lib/contribute";
import { signInHref } from "@/lib/door";
import { getI18n, serverApi, serverUser } from "@/lib/server";
import type { Atlas } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("record.create.title"), robots: { index: false, follow: false } };
}

export default async function NewRecordingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const asked = (await searchParams).craft;
  const slug = typeof asked === "string" && /^[a-z0-9-]{1,80}$/.test(asked) ? asked : "";
  const [{ t }, form, atlas, user] = await Promise.all([
    getI18n(),
    serverApi<FormInfo>("/contributions/form"),
    serverApi<Atlas>("/atlas"),
    serverUser(),
  ]);
  if (!form || !atlas) return <Offline />;
  if (!user) redirect(signInHref(`/studio/new${slug && `?craft=${slug}`}`));
  const crafts = atlas.crafts.map(({ slug: address, name, family }) => ({ slug: address, name, family }));
  const steps = [
    [t("record.door.s1t"), t("record.door.s1b")],
    [t("record.door.s2t"), t("record.door.s2b")],
    [t("record.door.s3t"), t("record.door.s3b")],
    [t("record.door.s4t"), t("record.door.s4b")],
  ];

  return (
    <div className="wrap py-10 lg:py-14">
      <Crumbs
        label={t("nav.crumbs")}
        items={[{ href: "/studio", label: t("nav.studio") }, { label: t("record.create.title") }]}
      />
      <header className="pb-8 pt-4">
        <h1 className="title-page">{t("record.create.title")}</h1>
        <p className="mt-3 max-w-[60ch] text-lg text-muted">{t("record.create.lead")}</p>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-16 lg:grid-cols-[minmax(0,44rem)_minmax(0,1fr)]">
        <Words of={["record"]}>
          <NewRecording
            form={form}
            crafts={crafts}
            craft={crafts.some((craft) => craft.slug === slug) ? slug : ""}
            holder={user.full_name}
          />
        </Words>
        {/* beside the form on a wide screen: where this step stands on the way to a lesson */}
        <aside aria-labelledby="way-title" className="hidden lg:block">
          <div className="sticky top-24 border-s border-line ps-6">
            <h2 id="way-title" className="eyebrow">
              {t("record.door.how")}
            </h2>
            <ol className="mt-3 space-y-4">
              {steps.map(([title, body], i) => (
                <li
                  key={title}
                  aria-current={i === 0 ? "step" : undefined}
                  className={i === 0 ? undefined : "opacity-70"}
                >
                  <span className="block font-semibold">
                    <span className="tabular-nums">{i + 1}. </span>
                    {title}
                  </span>
                  <span className="block text-sm text-muted">{body}</span>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}

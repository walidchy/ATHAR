import type { Metadata } from "next";
import Link from "next/link";
import { OpenForm } from "@/components/beside/OpenForm";
import { Offline } from "@/components/Offline";
import { Crumbs, Notice } from "@/components/ui";
import { Words } from "@/i18n/Words";
import type { PlaceForm } from "@/lib/beside";
import { signInHref } from "@/lib/door";
import { getI18n, serverApi, serverUser } from "@/lib/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("beside.open.title"), description: t("beside.open.lead") };
}

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function OpenPlacePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const [{ t }, form, user] = await Promise.all([
    getI18n(),
    serverApi<PlaceForm>("/apprenticeships/form"),
    serverUser(),
  ]);
  if (!form) return <Offline />;
  // a craft's page sends its practitioners here with the craft already chosen
  const craft = form.crafts.some((each) => each.slug === one(query.craft)) ? (one(query.craft) as string) : "";
  const here = `/apprenticeships/open${craft && `?craft=${craft}`}`;

  return (
    <div className="wrap py-10 lg:py-14">
      <Crumbs
        label={t("nav.crumbs")}
        items={[{ href: "/apprenticeships", label: t("nav.beside") }, { label: t("beside.open.title") }]}
      />
      <header className="mt-6 max-w-3xl">
        <h1 className="title-page">{t("beside.open.title")}</h1>
        <p className="mt-4 text-lg text-muted">{t("beside.open.lead")}</p>
      </header>
      <div className="mt-8 max-w-[50rem]">
        <Notice title={t("beside.list.roleTitle")}>{t("beside.list.role")}</Notice>
      </div>
      {user ? (
        <Words of={["beside"]}>
          <OpenForm form={form} name={user.full_name} craft={craft} />
        </Words>
      ) : (
        <>
          <p className="mt-8 max-w-[62ch] text-muted">{t("beside.open.account")}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={signInHref(here)} className="btn btn-env">
              {t("beside.open.signIn")}
            </Link>
            <Link href={signInHref(here, "register")} className="btn btn-ghost">
              {t("nav.register")}
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

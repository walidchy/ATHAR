import type { Metadata } from "next";
import Link from "next/link";
import { PlaceRow } from "@/components/beside/PlaceRow";
import { Offline } from "@/components/Offline";
import { StandingMark } from "@/components/record/StandingMark";
import { TabRow } from "@/components/TabRow";
import { Empty, Notice } from "@/components/ui";
import { notebookHref, PLACE_SIGN, placeHref, REQUEST_SIGN, type Mine, type PlaceList } from "@/lib/beside";
import { apart, formatDate } from "@/lib/format";
import { getI18n, serverApi, serverUser } from "@/lib/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("beside.list.title"), description: t("beside.list.lead") };
}

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function ApprenticeshipsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const craft = /^[a-z0-9-]{1,80}$/.test(one(query.craft) ?? "") ? (one(query.craft) as string) : "";
  const [{ t, locale }, list, user] = await Promise.all([
    getI18n(),
    serverApi<PlaceList>(`/apprenticeships${craft && `?craft=${craft}`}`),
    serverUser(),
  ]);
  if (!list) return <Offline />;
  const mine = user ? await serverApi<Mine>("/apprenticeships/mine", { asUser: true }) : null;
  const total = list.crafts.reduce((sum, each) => sum + each.count, 0);
  const tabs = [
    { href: "/apprenticeships", label: t("beside.list.all"), count: total, on: !craft },
    ...list.crafts.map((each) => ({
      href: `/apprenticeships?craft=${each.slug}`,
      label: each.name,
      count: each.count,
      on: each.slug === craft,
    })),
  ];
  const door = (
    <Link href="/apprenticeships/open" className="btn btn-ghost">
      {t("beside.list.open")}
    </Link>
  );

  return (
    <div className="wrap py-10 lg:py-14">
      <header className="max-w-3xl">
        <h1 className="title-page">{t("beside.list.title")}</h1>
        <p className="mt-4 text-lg text-muted">{t("beside.list.lead")}</p>
      </header>
      <div className="mt-8 max-w-[50rem]">
        <Notice title={t("beside.list.roleTitle")}>{t("beside.list.role")}</Notice>
      </div>

      {mine && (mine.sent.length > 0 || mine.openings.length > 0) && (
        <section aria-labelledby="yours-title" className="mt-12">
          <h2 id="yours-title" className="text-2xl">
            {t("beside.list.yours")}
          </h2>
          <div className="mt-5 grid gap-x-14 gap-y-8 lg:grid-cols-2">
            {mine.sent.length > 0 && (
              <div>
                <h3 className="font-semibold">{t("beside.list.asked")}</h3>
                <ul className="mt-3 divide-y divide-line border-y border-line">
                  {mine.sent.map((request) => (
                    <li
                      key={request.id}
                      className="opened flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3"
                    >
                      <p className="min-w-0">
                        <Link href={notebookHref(request.id)} className="opens link-name font-semibold">
                          {t("beside.list.with", { name: apart(request.opening.maker) })}
                        </Link>
                        <span className="block text-sm text-muted">
                          {request.opening.craft.name}, {formatDate(request.created_at, locale)}
                        </span>
                      </p>
                      <StandingMark
                        standing={REQUEST_SIGN[request.status]}
                        label={t(`beside.ask.status.${request.status}`)}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {mine.openings.length > 0 && (
              <div>
                <h3 className="font-semibold">{t("beside.list.opened")}</h3>
                <ul className="mt-3 divide-y divide-line border-y border-line">
                  {mine.openings.map((place) => (
                    <li
                      key={place.id}
                      className="opened flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3"
                    >
                      <p className="min-w-0">
                        <Link href={placeHref(place.id)} className="opens link-name font-semibold">
                          <bdi>{place.maker}</bdi>
                        </Link>
                        <span className="block text-sm text-muted">
                          {place.craft.name}, <bdi>{place.city}</bdi>
                        </span>
                        {place.waiting > 0 && (
                          <span className="block text-sm font-semibold text-envtext">
                            {t("beside.list.waiting", { n: place.waiting })}
                          </span>
                        )}
                      </p>
                      <StandingMark
                        standing={PLACE_SIGN[place.status]}
                        label={t(`beside.place.status.${place.status}`)}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      <section aria-labelledby="places-title" className="mt-12">
        {total === 0 ? (
          <>
            <h2 id="places-title" className="sr-only">
              {t("beside.list.empty")}
            </h2>
            <Empty
              title={t("beside.list.empty")}
              body={t("beside.list.emptyBody")}
              action={
                <Link href="/apprenticeships/open" className="btn btn-env">
                  {t("beside.list.open")}
                </Link>
              }
            />
          </>
        ) : (
          <>
            <h2 id="places-title" className="text-2xl">
              {t("beside.list.count", { n: total })}
            </h2>
            {list.crafts.length > 1 && (
              <nav aria-label={t("beside.list.crafts")} className="mt-5">
                <TabRow at={tabs.find((tab) => tab.on)?.href}>
                  {tabs.map((tab) => (
                    <li key={tab.href}>
                      <Link
                        href={tab.href}
                        className="tab block"
                        aria-current={tab.on ? "page" : undefined}
                        scroll={false}
                      >
                        {tab.label} <span className="tabular-nums text-muted">{tab.count}</span>
                      </Link>
                    </li>
                  ))}
                </TabRow>
              </nav>
            )}
            {list.openings.length === 0 ? (
              <p className="mt-6 text-muted">{t("beside.list.emptyCraft")}</p>
            ) : (
              <ul className="mt-6 divide-y divide-line border-y border-line">
                {list.openings.map((place) => (
                  <PlaceRow key={place.id} place={place} named />
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      {total > 0 && (
        <aside className="mt-14 grid gap-x-10 gap-y-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          <div>
            <h2 className="text-xl">{t("beside.list.teachTitle")}</h2>
            <p className="mt-2 max-w-[70ch] text-muted">{t("beside.list.teachBody")}</p>
          </div>
          {door}
        </aside>
      )}
    </div>
  );
}

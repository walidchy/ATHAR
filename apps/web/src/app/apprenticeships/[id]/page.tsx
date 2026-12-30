import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Asking } from "@/components/beside/Asking";
import { Desk } from "@/components/beside/Desk";
import { Keeper } from "@/components/beside/Keeper";
import { PlaceFacts } from "@/components/beside/PlaceFacts";
import { ReportPlace } from "@/components/beside/ReportPlace";
import { Offline } from "@/components/Offline";
import { Crumbs, EnvPanel, EnvScope, Notice } from "@/components/ui";
import { Words } from "@/i18n/Words";
import { placeHref, type Mine, type PlacePage } from "@/lib/beside";
import { signInHref } from "@/lib/door";
import { capital, formatDate, listOf } from "@/lib/format";
import { benchHref } from "@/lib/give";
import { tongue } from "@/lib/learn";
import { getI18n, serverApi, serverRead, serverUser } from "@/lib/server";

type Props = { params: Promise<{ id: string }> };

/** What the address of a place may look like: anything else is not asked of the API. */
const ID = /^[A-Za-z0-9-]{1,64}$/;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  if (!ID.test(id)) return {};
  const [{ t }, { data }] = await Promise.all([
    getI18n(),
    serverRead<PlacePage>(`/apprenticeships/${id}`, { asUser: true }),
  ]);
  if (!data) return {};
  return {
    title: t("beside.list.with", { name: data.maker }),
    description: data.teaches.slice(0, 160),
    // a place its practitioner or a reviewer reads before it is let in is nobody else's to find
    ...(data.shown ? {} : { robots: { index: false } }),
  };
}

export default async function PlaceRoute({ params }: Props) {
  const { id } = await params;
  if (!ID.test(id)) notFound();
  const [{ t, locale, messages }, { data: place, status }, user] = await Promise.all([
    getI18n(),
    serverRead<PlacePage>(`/apprenticeships/${id}`, { asUser: true }),
    serverUser(),
  ]);
  if (status === 404) notFound();
  if (!place) return <Offline />;

  const owned = "contact" in place && place.own ? place : null;
  const mine = owned ? await serverApi<Mine>("/apprenticeships/mine", { asUser: true }) : null;
  // a request its learner took back is no longer the practitioner's to read
  const requests =
    mine?.received.filter((request) => request.opening.id === place.id && request.status !== "withdrawn") ?? [];
  const said = tongue(place.language, locale);
  const tongues: Record<string, string> = messages.tongue;
  const here = placeHref(place.id);
  const env = place.environment;

  return (
    <Words of={["beside"]}>
      <EnvScope env={env}>
        <EnvPanel env={env} strength={0.28}>
          <div className="wrap pb-10 pt-8 lg:pb-12">
            <Crumbs
              onDark
              label={t("nav.crumbs")}
              items={[{ href: "/apprenticeships", label: t("nav.beside") }, { label: place.maker }]}
            />
            <p className="mt-8 text-sm">
              <Link href={`/crafts/${place.craft.slug}`} className="link link-quiet text-ivory/85">
                {place.craft.name}
              </Link>
            </p>
            <h1 className="title-door mt-1">
              <bdi>{place.maker}</bdi>
            </h1>
            <p className="mt-2 text-lg text-ivory/90">
              <bdi>{place.city}</bdi>
            </p>
            <PlaceFacts place={place} t={t} locale={locale} onDark className="mt-4" />
            {place.status === "approved" && place.decided_at && (
              <p className="mt-2 text-sm text-ivory/75">
                {t("beside.place.since", { date: formatDate(place.decided_at, locale) })}
              </p>
            )}
          </div>
        </EnvPanel>

        <div className="wrap py-10 lg:py-12">
          {owned && owned.status !== "approved" && (
            <div className="mb-8 max-w-[50rem]">
              <Notice
                tone={owned.status === "declined" || owned.status === "suspended" ? "warn" : "info"}
                title={t(`beside.place.status.${owned.status}`)}
              >
                <p>{t(`beside.place.hidden.${owned.status}`)}</p>
                {owned.review_note && (
                  <p className="written mt-2 whitespace-pre-line" dir="auto">
                    {t("beside.place.reviewer", { note: owned.review_note })}
                  </p>
                )}
              </Notice>
            </div>
          )}
          {!owned && !place.shown && (
            <div className="mb-8 max-w-[50rem]">
              <Notice title={t(`beside.place.status.${place.status}`)}>{t("beside.place.staff")}</Notice>
            </div>
          )}
          {place.is_sample && (
            <div className="mb-8 max-w-[50rem]">
              <Notice>{t("beside.place.sample")}</Notice>
            </div>
          )}

          <div className="grid items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
            <div className="space-y-10">
              {owned && <Desk requests={requests} />}

              <section aria-labelledby="teaches-title">
                <h2 id="teaches-title" className="text-2xl">
                  {t("beside.place.teaches")}
                </h2>
                <p className="mt-3 max-w-[68ch] whitespace-pre-line" {...said}>
                  {place.teaches}
                </p>
              </section>
              {place.asks && (
                <section aria-labelledby="asks-title">
                  <h2 id="asks-title" className="text-2xl">
                    {t("beside.place.asks")}
                  </h2>
                  <p className="mt-3 max-w-[68ch] whitespace-pre-line" {...said}>
                    {place.asks}
                  </p>
                </section>
              )}
              <section aria-labelledby="rhythm-title">
                <h2 id="rhythm-title" className="text-2xl">
                  {t("beside.place.rhythm")}
                </h2>
                <p className="mt-3 max-w-[68ch]" {...said}>
                  {place.rhythm}
                </p>
                <p className="mt-2 text-muted">
                  {t("beside.place.languages")}{" "}
                  <span className="text-fg">
                    {capital(
                      listOf(
                        place.languages.map((code) => tongues[code] ?? code),
                        locale,
                      ),
                    )}
                  </span>
                </p>
              </section>
              <section aria-labelledby="money-title">
                <h2 id="money-title" className="text-2xl">
                  {t("beside.place.money")}
                </h2>
                <p className="mt-3 font-semibold">{t(`beside.place.pay.${place.pay}`)}</p>
                {place.pay_note && (
                  <p className="mt-2 max-w-[68ch] whitespace-pre-line" {...said}>
                    {place.pay_note}
                  </p>
                )}
                <p className="mt-3 max-w-[68ch] text-sm text-muted">{t("beside.place.moneyNote")}</p>
              </section>
              {said.lang && (
                <p className="text-sm text-muted">
                  {t("beside.place.tongue", { language: tongues[place.language] ?? place.language })}
                </p>
              )}

              {place.works.lessons.length + place.works.gestures.length > 0 && (
                <section aria-labelledby="works-title">
                  <h2 id="works-title" className="text-2xl">
                    {t("beside.place.works")}
                  </h2>
                  <ul className="mt-4 divide-y divide-line border-y border-line">
                    {place.works.lessons.map((lesson) => (
                      <li key={lesson.slug} className="opened py-3">
                        <p className="text-sm text-muted">{t("beside.place.lesson")}</p>
                        <Link href={`/courses/${lesson.slug}`} className="opens link-name font-semibold">
                          {lesson.title}
                        </Link>
                      </li>
                    ))}
                    {place.works.gestures.map((gesture) => (
                      <li key={gesture.exercise} className="opened py-3">
                        <p className="text-sm text-muted">{t("beside.place.gesture")}</p>
                        <Link href={benchHref(gesture)} className="opens link-name font-semibold">
                          <bdi {...tongue(gesture.language, locale)}>{gesture.title}</bdi>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            <aside className="space-y-6">
              {owned ? (
                <Keeper place={owned} />
              ) : user ? (
                (place.shown || place.request) && <Asking place={place} request={place.request} />
              ) : (
                place.shown && (
                  <div className="panel p-5">
                    <h2 className="text-xl">{t("beside.ask.title")}</h2>
                    <p className="mt-2 text-muted">{t("beside.ask.account")}</p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <Link href={signInHref(here)} className="btn btn-env">
                        {t("beside.ask.signIn")}
                      </Link>
                      <Link href={signInHref(here, "register")} className="btn btn-ghost">
                        {t("nav.register")}
                      </Link>
                    </div>
                  </div>
                )
              )}
              {!owned && place.shown && (
                <ReportPlace id={place.id} reported={place.reported} signIn={user ? null : signInHref(here)} />
              )}
            </aside>
          </div>
        </div>
      </EnvScope>
    </Words>
  );
}

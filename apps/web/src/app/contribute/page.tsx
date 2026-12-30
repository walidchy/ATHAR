import type { Metadata } from "next";
import Link from "next/link";
import { Offline } from "@/components/Offline";
import { GiveGesture } from "@/components/record/GiveGesture";
import { NominateForm } from "@/components/record/NominateForm";
import { Road, type Stage } from "@/components/record/Road";
import { TabRow } from "@/components/TabRow";
import { LevelStar, Notice } from "@/components/ui";
import { Words } from "@/i18n/Words";
import type { FormInfo } from "@/lib/contribute";
import { signInHref } from "@/lib/door";
import type { GiveForm, GivenGesture } from "@/lib/give";
import { getI18n, serverApi, serverUser } from "@/lib/server";
import { LEVELS } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.contribute"), description: t("record.door.lead") };
}

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function ContributePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const naming = one(query.tab) === "name";
  const giving = one(query.tab) === "gesture";
  const teaching = one(query.tab) === "teach";
  const slug = /^[a-z0-9-]{1,80}$/.test(one(query.craft) ?? "") ? (one(query.craft) as string) : null;
  const [{ t }, form, user, craft, give] = await Promise.all([
    getI18n(),
    serverApi<FormInfo>("/contributions/form"),
    serverUser(),
    slug ? serverApi<{ slug: string; name: string }>(`/crafts/${slug}`) : null,
    giving ? serverApi<GiveForm>("/gestures/form") : null,
  ]);
  if (!form || (giving && !give)) return <Offline />;
  const given = giving && user ? await serverApi<GivenGesture[]>("/gestures", { asUser: true }) : null;

  const about = craft ? `craft=${craft.slug}` : "";
  const target = `/studio/new${about && `?${about}`}`;
  const tab = (name: string) => `/contribute?${about && `${about}&`}tab=${name}`;
  const tabs = [
    { href: `/contribute${about && `?${about}`}`, label: t("record.door.record"), on: !naming && !giving && !teaching },
    { href: tab("gesture"), label: t("record.door.gesture"), on: giving },
    { href: tab("teach"), label: t("record.door.teach"), on: teaching },
    { href: tab("name"), label: t("record.door.name"), on: naming },
  ];
  // the star of a craft changes on the day a reviewer opens the lesson, not before
  const stages: Stage[] = [
    { level: "named", title: t("record.door.s1t"), body: t("record.door.s1b") },
    { level: "named", title: t("record.door.s2t"), body: t("record.door.s2b") },
    { level: "named", title: t("record.door.s3t"), body: t("record.door.s3b") },
    { level: "taught", title: t("record.door.s4t"), body: t("record.door.s4b") },
  ];

  return (
    <div className="wrap py-10 lg:py-14">
      <header>
        <h1 className="title-page">{t("record.door.title")}</h1>
        <p className="mt-4 max-w-[62ch] text-lg text-muted">{t("record.door.lead")}</p>
      </header>

      <nav aria-label={t("record.door.ways")} className="mt-8">
        <TabRow at={tabs.find((tab) => tab.on)?.href}>
          {tabs.map((tab) => (
            <li key={tab.href}>
              <Link href={tab.href} className="tab block" aria-current={tab.on ? "page" : undefined} scroll={false}>
                {tab.label}
              </Link>
            </li>
          ))}
        </TabRow>
      </nav>

      {giving && give ? (
        <div className="mt-8">
          <p className="max-w-[62ch]">{t("record.give.lead")}</p>
          {give.workshops.length === 0 ? (
            <div className="mt-6 max-w-[46rem]">
              <Notice>{t("record.give.none")}</Notice>
            </div>
          ) : user ? (
            <Words of={["record", "studio"]}>
              <GiveGesture form={give} name={user.full_name} initial={given ?? []} />
            </Words>
          ) : (
            <>
              <p className="mt-3 max-w-[62ch] text-muted">{t("record.give.account")}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href={signInHref(tab("gesture"))} className="btn btn-env">
                  {t("record.give.signIn")}
                </Link>
                <Link href={signInHref(tab("gesture"), "register")} className="btn btn-ghost">
                  {t("record.door.join")}
                </Link>
              </div>
            </>
          )}
        </div>
      ) : teaching ? (
        <div className="mt-8 max-w-[62ch]">
          <p>{t("record.teach.lead")}</p>
          <ul className="mt-5 list-disc space-y-1.5 ps-5 text-muted">
            <li>{t("record.teach.says")}</li>
            <li>{t("record.teach.reviewed")}</li>
            <li>{t("record.teach.reach")}</li>
          </ul>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href={`/apprenticeships/open${about && `?${about}`}`} className="btn btn-env">
              {t("beside.list.open")}
            </Link>
            <Link href={`/apprenticeships${about && `?${about}`}`} className="btn btn-ghost">
              {t("record.teach.see")}
            </Link>
          </div>
        </div>
      ) : naming ? (
        <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <div>
            <p className="max-w-[62ch]">
              {t("record.name.lead")} {t("record.name.noAccount")}
            </p>
            <Words of={["record"]}>
              <NominateForm />
            </Words>
          </div>
          <aside aria-labelledby="levels-title" className="lg:pt-1">
            <h2 id="levels-title" className="eyebrow">
              {t("record.name.levels")}
            </h2>
            <ol className="mt-3">
              {LEVELS.map((level) => (
                <li key={level} className="flex gap-3 border-t border-line py-3">
                  <LevelStar level={level} size={22} className="mt-0.5" />
                  <p>
                    <span className="block font-semibold">{t(`level.${level}`)}</span>
                    <span className="block text-sm text-muted">{t(`levelHelp.${level}`)}</span>
                  </p>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      ) : (
        <>
          {craft && (
            <div className="mt-8 max-w-[46rem]">
              <Notice title={t("record.door.forCraft", { name: craft.name })}>{t("record.door.forCraftBody")}</Notice>
            </div>
          )}
          <section aria-labelledby="how-title" className="mt-10">
            <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
              <div>
                <h2 id="how-title" className="text-3xl">
                  {t("record.door.how")}
                </h2>
                {!user && <p className="mt-2 max-w-[62ch] text-muted">{t("record.door.account")}</p>}
              </div>
              <div className="flex flex-wrap gap-3">
                {user ? (
                  <>
                    <Link href={target} className="btn btn-env">
                      {t("record.door.start")}
                    </Link>
                    <Link href="/studio" className="btn btn-ghost">
                      {t("record.door.mine")}
                    </Link>
                  </>
                ) : (
                  <>
                    <Link href={signInHref(target)} className="btn btn-env">
                      {t("record.door.signIn")}
                    </Link>
                    <Link href={signInHref(target, "register")} className="btn btn-ghost">
                      {t("record.door.join")}
                    </Link>
                  </>
                )}
              </div>
            </div>
            <Road stages={stages} className="mt-8" />
          </section>

          <div className="mt-14 grid gap-x-16 gap-y-10 border-t border-line pt-10 lg:grid-cols-2">
            <section aria-labelledby="send-title">
              <h2 id="send-title" className="text-2xl">
                {t("record.door.send")}
              </h2>
              <div className="mt-3 space-y-3 text-muted">
                <p>{t("record.door.film", { mb: form.max_mb, minutes: form.max_minutes })}</p>
                <p>{t("record.door.words")}</p>
                <p>{form.speech ? t("record.door.speechOn") : t("record.door.speechOff")}</p>
              </div>
            </section>
            <section aria-labelledby="yours-title">
              <h2 id="yours-title" className="text-2xl">
                {t("record.door.yours")}
              </h2>
              <p className="mt-3 text-muted">{t("record.door.yoursBody")}</p>
              <p className="mt-4">
                <Link href="/content-policy" className="link">
                  {t("record.door.rules")}
                </Link>
              </p>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

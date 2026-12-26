import type { Metadata } from "next";
import Link from "next/link";
import { Offline } from "@/components/Offline";
import { NominateForm } from "@/components/record/NominateForm";
import { LevelStar, Notice } from "@/components/ui";
import { Words } from "@/i18n/Words";
import type { FormInfo } from "@/lib/contribute";
import { signInHref } from "@/lib/door";
import { getI18n, serverApi, serverUser } from "@/lib/server";
import type { Level } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.contribute"), description: t("record.door.lead") };
}

const LEVELS: Level[] = ["named", "sourced", "recorded", "taught"];
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function ContributePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const naming = one(query.tab) === "name";
  const slug = /^[a-z0-9-]{1,80}$/.test(one(query.craft) ?? "") ? (one(query.craft) as string) : null;
  const [{ t }, form, user, craft] = await Promise.all([
    getI18n(),
    serverApi<FormInfo>("/contributions/form"),
    serverUser(),
    slug ? serverApi<{ slug: string; name: string }>(`/crafts/${slug}`) : null,
  ]);
  if (!form) return <Offline />;

  const about = craft ? `craft=${craft.slug}` : "";
  const target = `/studio/new${about && `?${about}`}`;
  const tabs = [
    { href: `/contribute${about && `?${about}`}`, label: t("record.door.record"), on: !naming },
    { href: `/contribute?${about && `${about}&`}tab=name`, label: t("record.door.name"), on: naming },
  ];
  const steps = [
    [t("record.door.s1t"), t("record.door.s1b")],
    [t("record.door.s2t"), t("record.door.s2b")],
    [t("record.door.s3t"), t("record.door.s3b")],
    [t("record.door.s4t"), t("record.door.s4b")],
  ];

  return (
    <div className="wrap py-10 lg:py-14">
      <header>
        <h1 className="title-page">{t("record.door.title")}</h1>
        <p className="mt-4 max-w-[62ch] text-lg text-muted">{t("record.door.lead")}</p>
      </header>

      <nav aria-label={t("record.door.ways")} className="mt-8">
        <ul className="tabs">
          {tabs.map((tab) => (
            <li key={tab.href}>
              <Link href={tab.href} className="tab block" aria-current={tab.on ? "page" : undefined} scroll={false}>
                {tab.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {naming ? (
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
        <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <section aria-labelledby="how-title">
            {craft && (
              <div className="mb-8">
                <Notice title={t("record.door.forCraft", { name: craft.name })}>{t("record.door.forCraftBody")}</Notice>
              </div>
            )}
            <h2 id="how-title" className="text-2xl">
              {t("record.door.how")}
            </h2>
            <ol className="mt-5">
              {steps.map(([title, body], i) => (
                <li key={title} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3 border-t border-line py-4">
                  <span className="display text-2xl tabular-nums text-muted" aria-hidden="true">
                    {i + 1}
                  </span>
                  <p>
                    <span className="block font-semibold">{title}</span>
                    <span className="block text-muted">{body}</span>
                  </p>
                </li>
              ))}
            </ol>
          </section>

          <div className="space-y-8">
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
              <p className="mt-3">
                <Link
                  href="/content-policy"
                  className="font-semibold text-[var(--env-text)] underline underline-offset-4"
                >
                  {t("record.door.rules")}
                </Link>
              </p>
            </section>
            <div className="border-t border-line pt-6">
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
              {!user && <p className="mt-3 text-sm text-muted">{t("record.door.account")}</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

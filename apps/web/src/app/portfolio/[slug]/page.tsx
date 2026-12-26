import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Hammer, MapPin, X } from "lucide-react";
import { Offline } from "@/components/Offline";
import { PieceThumb, hasThumb } from "@/components/space/PieceThumb";
import { Eyebrow, Notice } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { loomRef, type LoomRef } from "@/lib/kept";
import { getI18n, serverApi, serverRead } from "@/lib/server";
import type { KeptPiece, Profile } from "@/lib/space";

interface Portfolio {
  name: string;
  bio: string;
  region: string;
  interests: string[];
  courses: { slug: string; title: string; completed_at: string }[];
  projects: KeptPiece[];
}

type Props = { params: Promise<{ slug: string }> };

const read = (slug: string) => serverRead<Portfolio>(`/portfolios/${encodeURIComponent(slug)}`);

/** Its owner chose who gets the address: a search engine is not among them. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ t }, { data }] = await Promise.all([getI18n(), read((await params).slug)]);
  return {
    title: data?.name,
    description: data ? t("space.portfolio.lead", { name: data.name }) : undefined,
    robots: { index: false, follow: false },
  };
}

export default async function PortfolioPage({ params }: Props) {
  const { slug } = await params;
  const [{ t, locale }, { data, status }, me] = await Promise.all([
    getI18n(),
    read(slug),
    serverApi<Profile>("/users/me/profile", { asUser: true }),
  ]);
  if (status === 404) notFound();
  if (!data) return <Offline />;

  const loomSlugs = [
    ...new Set(data.projects.filter((piece) => piece.kind === "loom").map((piece) => piece.workshop)),
  ].slice(0, 6);
  const looms: Record<string, LoomRef> = {};
  await Promise.all(
    loomSlugs.map(async (bench) => {
      const ref = loomRef(
        (await serverApi<{ definition: unknown }>(`/workshops/${encodeURIComponent(bench)}`))?.definition,
      );
      if (ref) looms[bench] = ref;
    }),
  );

  return (
    <div className="wrap py-10 lg:py-14">
      {me?.portfolio_slug === slug && (
        <div className="mb-8 max-w-[46rem]">
          <Notice
            action={
              <Link href="/profile#public" className="btn btn-ghost btn-sm">
                {t("nav.profile")}
              </Link>
            }
          >
            {t("space.portfolio.mine")}
          </Notice>
        </div>
      )}
      <header className="max-w-[46rem]">
        <Eyebrow>{t("space.portfolio.eyebrow")}</Eyebrow>
        <h1 className="mt-4 text-[clamp(2rem,4vw,3.2rem)]">
          <bdi>{data.name}</bdi>
        </h1>
        {data.region && (
          <p className="mt-3 flex items-center gap-1.5 text-muted">
            <MapPin size={16} aria-hidden="true" />
            <bdi>{data.region}</bdi>
          </p>
        )}
        {data.bio && (
          <p className="mt-4 whitespace-pre-line text-lg" dir="auto">
            {data.bio}
          </p>
        )}
        {data.interests.length > 0 && (
          <div className="mt-5">
            <p className="text-sm font-semibold text-muted">{t("space.portfolio.interests")}</p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {data.interests.map((interest) => (
                <li key={interest} className="chip">
                  <bdi>{interest}</bdi>
                </li>
              ))}
            </ul>
          </div>
        )}
      </header>

      <section aria-labelledby="pieces" className="mt-12 border-t border-line pt-8">
        <h2 id="pieces" className="text-2xl">
          {t("space.portfolio.pieces")}
        </h2>
        <p className="mt-2 max-w-[62ch] text-muted">{t("space.portfolio.honest")}</p>
        {data.projects.length === 0 ? (
          <p className="mt-6 text-muted">{t("space.portfolio.noPieces")}</p>
        ) : (
          <ul className="mt-8 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {data.projects.map((piece) => (
              <li key={piece.id}>
                <div className="aspect-square w-full overflow-hidden border border-line">
                  {hasThumb(piece, looms) ? (
                    <PieceThumb
                      piece={piece}
                      looms={looms}
                      label={t("space.kept.picture", { title: piece.title })}
                      className="h-full w-full"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-muted">
                      <span className="flex flex-col items-center gap-2 text-sm">
                        <Hammer size={26} aria-hidden="true" />
                        {t("space.kept.noPicture")}
                      </span>
                    </div>
                  )}
                </div>
                <h3 className="mt-3 text-lg">
                  <bdi>{piece.title}</bdi>
                </h3>
                <p className="mt-0.5 flex flex-wrap gap-x-4 text-sm text-muted">
                  <bdi>{piece.bench}</bdi>
                  <bdi>{piece.exercise}</bdi>
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-x-4 text-sm">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    {piece.passed ? <Check size={15} aria-hidden="true" /> : <X size={15} aria-hidden="true" />}
                    {t(piece.passed ? "space.kept.passed" : "space.kept.notPassed")}
                  </span>
                  <span className="tabular-nums">{t("space.kept.score", { score: Math.round(piece.score) })}</span>
                  <span className="text-muted">{formatDate(piece.updated_at, locale)}</span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="finished" className="mt-12 border-t border-line pt-8">
        <h2 id="finished" className="text-2xl">
          {t("space.portfolio.courses")}
        </h2>
        {data.courses.length === 0 ? (
          <p className="mt-4 text-muted">{t("space.portfolio.noCourses")}</p>
        ) : (
          <ul className="mt-5 max-w-[46rem] divide-y divide-[var(--line)] border-y border-line">
            {data.courses.map((course) => (
              <li key={course.slug} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3">
                <Link href={`/courses/${course.slug}`} className="font-medium underline-offset-4 hover:underline">
                  <bdi>{course.title}</bdi>
                </Link>
                <span className="text-sm text-muted">
                  {t("space.portfolio.finishedOn", { date: formatDate(course.completed_at, locale) })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

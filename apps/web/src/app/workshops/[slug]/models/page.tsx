import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Offline } from "@/components/Offline";
import { Plate } from "@/components/Plate";
import { StarMark } from "@/components/space/StarMark";
import { Crumbs, EnvPanel, EnvScope } from "@/components/ui";
import { cx } from "@/lib/format";
import { HOUSE } from "@/lib/learn";
import { getI18n, serverRead } from "@/lib/server";
import type { PatternBook } from "@/lib/types";

type Props = { params: Promise<{ slug: string }> };

/** What a model of each kind of bench is made of, and counted in. */
const MADE_OF = {
  zellige: "studio.zellige.placed",
  loom: "studio.loom.rows",
  woodworking: "studio.wood.pieces",
} as const;

const read = async (slug: string) =>
  serverRead<PatternBook>(`/workshops/${encodeURIComponent(slug)}/models`, { asUser: true });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ t }, { data }] = await Promise.all([getI18n(), read((await params).slug)]);
  return data ? { title: `${t("studio.book.title")}, ${data.title}`, description: t("studio.book.body") } : {};
}

export default async function PatternBookPage({ params }: Props) {
  const [{ t }, { data: book, status }] = await Promise.all([getI18n(), read((await params).slug)]);
  if (status === 404) notFound();
  if (!book) return <Offline />;

  const env = book.craft?.environment ?? HOUSE;
  const bench = `/workshops/${book.slug}`;
  const at = (model: string) => `${bench}?challenge=${encodeURIComponent(model)}`;
  const models = book.families.flatMap((family) => family.models);
  const made = models.filter((model) => model.passed).length;
  const next = models.find((model) => !model.passed);
  const cover = models.find((model) => model.id === book.cover) ?? models[0];
  // families of three fill the page with three plates in a row, larger than those of a long book
  const small = Math.max(...book.families.map((family) => family.models.length)) > 3;

  return (
    <EnvScope env={env}>
      <EnvPanel env={env} strength={0.28}>
        <div className="wrap relative pb-14 pt-8 lg:pb-20">
          <Crumbs
            onDark
            label={t("nav.crumbs")}
            items={[
              { href: "/workshops", label: t("nav.workshops") },
              { href: bench, label: book.title },
              { label: t("studio.book.title") },
            ]}
          />
          <div className="mt-10 grid items-center gap-x-14 gap-y-10 md:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
            <div>
              <h1 className="title-door">{t("studio.book.title")}</h1>
              <p className="mt-4 max-w-[54ch] text-lg text-ivory/90">{t("studio.book.body")}</p>
              <ul className="mt-5 flex flex-wrap items-baseline gap-x-5 gap-y-2">
                {book.families.map((family) => (
                  <li key={family.id}>
                    <a href={`#${family.id}`} className="link link-quiet gap-1.5">
                      {family.title}
                      <span className="tabular-nums text-ivory/80">{family.models.length}</span>
                    </a>
                  </li>
                ))}
              </ul>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                {next && (
                  <Link href={at(next.id)} className="btn btn-gold">
                    {t(made ? "studio.book.goOn" : "studio.book.begin", { title: next.title })}
                  </Link>
                )}
                <p className="text-sm text-ivory/85">{t("studio.book.made", { made, n: models.length })}</p>
              </div>
              <p className="mt-8 max-w-[56ch] text-sm text-ivory/80">{t("studio.book.practice")}</p>
            </div>
            <Link
              href={at(cover.id)}
              aria-label={cover.title}
              className="mx-auto block w-full max-w-[22rem] md:max-w-none"
            >
              <Plate picture={cover.picture} lay className="w-full lg:-my-10" />
            </Link>
          </div>
        </div>
      </EnvPanel>

      <div className="wrap pb-20 pt-4">
        {book.families.map((family) => (
          <section key={family.id} aria-labelledby={family.id} className="pt-14">
            <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
              <div className="max-w-[60ch]">
                <h2 id={family.id} className="title-part">
                  {family.title}
                </h2>
                <p className="mt-3 text-muted">{family.note}</p>
              </div>
              <p className="text-sm text-muted">
                {t("studio.book.made", {
                  made: family.models.filter((model) => model.passed).length,
                  n: family.models.length,
                })}
              </p>
            </div>
            <ul
              className={cx(
                "mt-10 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 sm:gap-x-10 lg:gap-y-14",
                small ? "lg:grid-cols-4 lg:gap-x-12" : "lg:gap-x-20",
              )}
            >
              {family.models.map((model) => (
                <li key={model.id}>
                  <Link href={at(model.id)} className="plate-door">
                    <Plate picture={model.picture} className="w-full" />
                    <span className="mt-4 flex items-start gap-2.5">
                      <StarMark
                        state={model.passed ? "laid" : model.attempts ? "begun" : "pencil"}
                        className="mt-0.5 text-muted"
                      />
                      <span className="min-w-0">
                        <span className="plate-name">{model.title}</span>
                        <span className="flex flex-wrap gap-x-3 text-sm text-muted">
                          <span>{t(MADE_OF[book.kind as keyof typeof MADE_OF], { n: model.pieces })}</span>
                          {model.passed && <span className="font-semibold text-fg">{t("studio.book.done")}</span>}
                        </span>
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="mt-20 max-w-[62ch] text-sm text-muted">{t("studio.book.origin")}</p>
      </div>
    </EnvScope>
  );
}

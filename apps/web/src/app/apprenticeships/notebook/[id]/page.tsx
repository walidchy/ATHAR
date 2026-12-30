import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Ending, NotebookLines } from "@/components/beside/Notebook";
import { Reach } from "@/components/beside/Reach";
import { ReportPlace } from "@/components/beside/ReportPlace";
import { Offline } from "@/components/Offline";
import { StandingMark } from "@/components/record/StandingMark";
import { Crumbs, EnvScope, Notice } from "@/components/ui";
import { Words } from "@/i18n/Words";
import { notebookHref, placeHref, REQUEST_SIGN, together, type Notebook } from "@/lib/beside";
import { signInHref } from "@/lib/door";
import { apart, formatDate, money } from "@/lib/format";
import { looksOf } from "@/lib/pieces";
import { getI18n, serverApi, serverRead } from "@/lib/server";
import type { KeptPiece } from "@/lib/space";
import type { Atlas } from "@/lib/types";

type Props = { params: Promise<{ id: string }> };

const ID = /^[A-Za-z0-9-]{1,64}$/;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  // what two people write to each other is nobody else's to find
  return { title: t("beside.book.title"), robots: { index: false } };
}

export default async function NotebookPage({ params }: Props) {
  const { id } = await params;
  if (!ID.test(id)) notFound();
  const [{ t, locale }, { data: book, status }, atlas] = await Promise.all([
    getI18n(),
    serverRead<Notebook>(`/apprenticeships/requests/${id}`, { asUser: true }),
    serverApi<Atlas>("/atlas"),
  ]);
  if (status === 401) redirect(signInHref(notebookHref(id)));
  if (status === 404) notFound();
  if (!book) return <Offline />;

  const place = book.opening;
  const open = together(book.status);
  const shown = book.entries.map((entry) => entry.piece).filter((piece): piece is KeptPiece => piece !== null);
  const looks = await looksOf(shown, atlas?.crafts ?? []);
  const today = new Date().toISOString().slice(0, 10);
  // its practitioner reads a place at any time; a learner only while it is on the list
  const door = book.role === "practitioner" || place.shown;
  const sums = (amount: number, currency: string) => apart(money(amount, currency, locale));

  return (
    <Words of={["beside", "space"]}>
      <EnvScope env={place.environment} className="wrap py-10 lg:py-14">
        <Crumbs
          label={t("nav.crumbs")}
          items={[{ href: "/apprenticeships", label: t("nav.beside") }, { label: t("beside.book.title") }]}
        />
        <header className="mt-6">
          <h1 id="book-title" tabIndex={-1} className="title-page outline-none">
            {t("beside.book.title")}
          </h1>
          <p className="mt-3 text-lg text-muted">
            {t("beside.book.of", { learner: apart(book.learner), maker: apart(place.maker) })}
          </p>
          <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <StandingMark standing={REQUEST_SIGN[book.status]} label={t(`beside.ask.status.${book.status}`)} />
            <span className="text-muted">{place.craft.name}</span>
            {door && (
              <Link href={placeHref(place.id)} className="link link-quiet">
                {t("beside.book.place")}
              </Link>
            )}
          </p>
        </header>

        {book.status === "ended" && (
          <div className="mt-8 max-w-[50rem]">
            <Notice>{t("beside.book.endedOn", { date: formatDate(book.ended_at, locale) })}</Notice>
          </div>
        )}
        {book.status === "sent" && (
          <div className="mt-8 max-w-[50rem]">
            <Notice>{t("beside.book.waiting")}</Notice>
          </div>
        )}

        <div className="mt-10 grid items-start gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <div>
            {open ? (
              <NotebookLines book={book} looks={looks} today={today} />
            ) : (
              <section aria-labelledby="request-title">
                <h2 id="request-title" className="text-2xl">
                  {t("beside.book.request")}
                </h2>
                <p className="mt-2 text-sm text-muted">
                  {t("beside.book.wrote", { name: apart(book.learner), date: formatDate(book.created_at, locale) })}
                </p>
                <p className="written mt-3 max-w-[68ch] whitespace-pre-line" dir="auto">
                  {book.message}
                </p>
                {book.answer && (
                  <p className="written mt-4 max-w-[68ch] whitespace-pre-line" dir="auto">
                    {t("beside.ask.answer", { answer: book.answer })}
                  </p>
                )}
              </section>
            )}
          </div>

          {open && (
            <aside className="space-y-8">
              <section aria-labelledby="reach-title" className="panel p-5">
                <h2 id="reach-title" className="text-xl">
                  {t("beside.book.reachTitle")}
                </h2>
                <dl className="mt-3 space-y-3">
                  <div>
                    <dt className="text-sm text-muted">
                      <bdi>{place.maker}</bdi>
                    </dt>
                    <dd className="font-medium">
                      <Reach text={book.contact} />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-muted">
                      <bdi>{book.learner}</bdi>
                    </dt>
                    <dd className="font-medium">
                      <Reach text={book.reach} />
                    </dd>
                  </div>
                </dl>
                <p className="mt-3 text-sm text-muted">{t("beside.book.reachNote")}</p>
              </section>

              <section aria-labelledby="paid-title">
                <h2 id="paid-title" className="text-xl">
                  {t("beside.book.paidTitle")}
                </h2>
                {book.paid.length > 0 && (
                  <ul className="mt-3 space-y-3">
                    {book.paid.map((sum) => (
                      <li key={`${sum.currency}-${sum.payer}`}>
                        <p className="font-semibold">{t(`beside.book.by.${sum.payer}`)}</p>
                        <p className="text-sm tabular-nums">
                          {sum.agreed > 0 && (
                            <span className="block">
                              {t("beside.book.agreed", { amount: sums(sum.agreed, sum.currency) })}
                            </span>
                          )}
                          {sum.said > 0 && (
                            <span className="block text-muted">
                              {t("beside.book.said", { amount: sums(sum.said, sum.currency) })}
                            </span>
                          )}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 text-sm text-muted">{t("beside.book.paidNote")}</p>
              </section>

              <section aria-labelledby="request-title">
                <h2 id="request-title" className="text-xl">
                  {t("beside.book.request")}
                </h2>
                <p className="mt-2 text-sm text-muted">
                  {t("beside.book.wrote", { name: apart(book.learner), date: formatDate(book.created_at, locale) })}
                </p>
                <p className="written mt-2 whitespace-pre-line text-ui" dir="auto">
                  {book.message}
                </p>
                {book.answer && (
                  <p className="written mt-3 whitespace-pre-line text-ui" dir="auto">
                    {t("beside.ask.answer", { answer: book.answer })}
                  </p>
                )}
              </section>

              <section className="space-y-4 border-t border-line pt-6">
                <p className="text-sm text-muted">{t("beside.book.keep")}</p>
                <p>
                  <Link href="/profile" className="link link-quiet text-sm">
                    {t("beside.book.export")}
                  </Link>
                </p>
                {book.status === "accepted" && <Ending id={book.id} />}
                {book.role === "learner" && <ReportPlace id={place.id} reported={false} signIn={null} />}
              </section>
            </aside>
          )}
        </div>
      </EnvScope>
    </Words>
  );
}

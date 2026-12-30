import Link from "next/link";
import { Logo } from "@/components/Logo";
import { DOC_PAGES } from "@/lib/project";
import { getI18n } from "@/lib/server";

export async function Footer() {
  const { t } = await getI18n();
  const groups = [
    {
      title: t("footer.explore"),
      links: [
        ["/crafts", t("nav.atlas")],
        ["/films", t("nav.films")],
        ["/courses", t("nav.courses")],
        ["/workshops", t("nav.workshops")],
        ["/paths", t("nav.paths")],
        ["/apprenticeships", t("nav.beside")],
        ["/contribute", t("nav.contribute")],
      ],
    },
    { title: t("footer.project"), links: DOC_PAGES.project.map(([href, key]) => [href, t(key)]) },
    { title: t("footer.rules"), links: DOC_PAGES.rules.map(([href, key]) => [href, t(key)]) },
  ];
  return (
    <footer className="mt-24 border-t border-line bg-card">
      <div className="wrap grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-sm">
          <Logo />
          <p className="display mt-5 text-xl">{t("brand.tagline")}</p>
          <p className="mt-3 text-sm text-muted">{t("footer.promise")}</p>
        </div>
        {groups.map((g) => (
          <nav key={g.title} aria-label={g.title}>
            <p className="eyebrow mb-3">{g.title}</p>
            <ul className="space-y-1.5 text-ui">
              {g.links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="link-name inline-flex min-h-6 items-center">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="wrap flex flex-wrap items-center justify-between gap-2 py-5 text-sm text-muted">
          <p>{t("brand.born")}</p>
          <p>{t("footer.independent")}</p>
        </div>
      </div>
    </footer>
  );
}

import Link from "next/link";
import { Logo } from "@/components/Logo";
import { getI18n } from "@/lib/server";

export async function Footer() {
  const { t } = await getI18n();
  const groups = [
    {
      title: t("footer.explore"),
      links: [
        ["/crafts", t("nav.atlas")],
        ["/courses", t("nav.courses")],
        ["/workshops", t("nav.workshops")],
        ["/paths", t("nav.paths")],
        ["/contribute", t("nav.contribute")],
      ],
    },
    {
      title: t("footer.project"),
      links: [
        ["/about", t("footer.about")],
        ["/mission", t("footer.mission")],
        ["/roadmap", t("footer.roadmap")],
        ["/contact", t("footer.contact")],
      ],
    },
    {
      title: t("footer.rules"),
      links: [
        ["/privacy", t("footer.privacy")],
        ["/terms", t("footer.terms")],
        ["/content-policy", t("footer.content")],
        ["/accessibility", t("footer.accessibility")],
      ],
    },
  ];
  return (
    <footer className="mt-24 border-t border-line bg-card">
      <div className="wrap grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-sm">
          <Logo />
          <p className="display mt-5 text-xl leading-snug">{t("brand.tagline")}</p>
          <p className="mt-3 text-sm text-muted">{t("footer.promise")}</p>
        </div>
        {groups.map((g) => (
          <nav key={g.title} aria-label={g.title}>
            <p className="eyebrow mb-3">{g.title}</p>
            <ul className="space-y-2 text-[0.95rem]">
              {g.links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="underline-offset-4 hover:underline">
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

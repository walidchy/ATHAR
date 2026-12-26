import Link from "next/link";
import type { ReactNode } from "react";
import { DOC_PAGES, type DocGroup } from "@/lib/project";
import { getI18n } from "@/lib/server";

/**
 * A page of text about the project or its rules: the pages of the same group stand beside it,
 * as a row to swipe on a phone and as a column on a wider screen.
 */
export async function DocPage({
  group,
  path,
  title,
  lead,
  children,
}: {
  group: DocGroup;
  path: string;
  title: string;
  lead: string;
  children: ReactNode;
}) {
  const { t } = await getI18n();
  const label = t(`pages.nav.${group}`);
  return (
    <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-8 py-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:py-14">
      <nav aria-label={label} className="lg:sticky lg:top-24 lg:self-start">
        <p className="eyebrow mb-3 hidden lg:block">{label}</p>
        <ul className="tabs tabs-side">
          {DOC_PAGES[group].map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="tab" aria-current={href === path ? "page" : undefined}>
                {t(key)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <article className="doc">
        <h1 className="title-page">{title}</h1>
        <p className="mt-4 text-lg text-muted">{lead}</p>
        {children}
      </article>
    </div>
  );
}

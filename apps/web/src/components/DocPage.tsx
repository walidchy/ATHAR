import type { ReactNode } from "react";
import { SidePage } from "@/components/SidePage";
import { DOC_PAGES, type DocGroup } from "@/lib/project";
import { getI18n } from "@/lib/server";

/** A page of text about the project or its rules, with the pages of the same group beside it. */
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
  return (
    <SidePage
      label={t(`pages.nav.${group}`)}
      pages={DOC_PAGES[group].map(([href, key]) => ({ href, name: t(key) }))}
      here={path}
    >
      <article className="doc">
        <h1 className="title-page">{title}</h1>
        <p className="mt-4 text-lg text-muted">{lead}</p>
        {children}
      </article>
    </SidePage>
  );
}

import { redirect } from "next/navigation";
import type { ReactElement, ReactNode } from "react";
import { NoEntry } from "@/components/NoEntry";
import { Offline } from "@/components/Offline";
import { SidePage } from "@/components/SidePage";
import { ADMIN_PAGES, type AdminSection } from "@/lib/admin";
import { signInHref } from "@/lib/door";
import { getI18n, serverRead } from "@/lib/server";

/**
 * Reads what a page of the administration shows, as the visitor. Anyone else stops here: sent to
 * sign in, told the page is not theirs, or told the server did not answer. The server decides who
 * is an administrator; this only says so in the visitor's language.
 */
export async function adminRead<T extends readonly unknown[]>(
  here: string,
  ...paths: { [K in keyof T]: string }
): Promise<{ stop: ReactElement; data: null } | { stop: null; data: T }> {
  const reads = await Promise.all((paths as string[]).map((path) => serverRead<unknown>(path, { asUser: true })));
  if (reads.some((read) => read.status === 401)) redirect(signInHref(here));
  if (reads.some((read) => read.status === 403)) {
    const { t } = await getI18n();
    return { stop: <NoEntry title={t("admin.noEntry.title")} body={t("admin.noEntry.body")} />, data: null };
  }
  if (reads.some((read) => read.data === null)) return { stop: <Offline />, data: null };
  return { stop: null, data: reads.map((read) => read.data) as unknown as T };
}

/** What the browser's tab says, and a word to search engines: these pages are nobody's to index. */
export async function adminTitle(section: AdminSection) {
  const { t } = await getI18n();
  return { title: `${t(`admin.nav.${section}`)} · ${t("admin.title")}`, robots: { index: false, follow: false } };
}

/** One page of the administration, with the others beside it. */
export async function AdminPage({
  section,
  lead,
  children,
}: {
  section: AdminSection;
  lead: string;
  children: ReactNode;
}) {
  const { t } = await getI18n();
  return (
    <SidePage
      label={t("admin.title")}
      pages={ADMIN_PAGES.map(([href, name]) => ({ href, name: t(`admin.nav.${name}`) }))}
      here={ADMIN_PAGES.find(([, name]) => name === section)![0]}
    >
      <div className="min-w-0">
        <header>
          <h1 className="title-page">{t(`admin.nav.${section}`)}</h1>
          <p className="mt-3 max-w-[66ch] text-lg text-muted">{lead}</p>
        </header>
        {children}
      </div>
    </SidePage>
  );
}

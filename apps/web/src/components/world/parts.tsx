import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { getI18n } from "@/lib/server";

/**
 * One part of a craft's page, under a title an address can point at. A `band` stands on the lighter ground, its title
 * beside what it holds: it is for what a learner consults, between the parts they work through.
 */
export function Section({
  id,
  title,
  body,
  action,
  band = false,
  children,
}: {
  id: string;
  title: string;
  body?: ReactNode;
  /** where the title leads, under it */
  action?: ReactNode;
  band?: boolean;
  children?: ReactNode;
}) {
  const head = (
    <>
      <h2 id={`${id}-title`} className="text-3xl">
        {title}
      </h2>
      {body && <p className="mt-2 max-w-[62ch] text-muted">{body}</p>}
      {action && <p className="mt-3">{action}</p>}
    </>
  );
  if (band)
    return (
      <section
        id={id}
        aria-labelledby={`${id}-title`}
        className="mt-14 scroll-mt-16 border-y border-line bg-card lg:mt-20"
      >
        <div className="wrap grid gap-x-14 gap-y-8 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.3fr)] lg:py-16">
          <div>{head}</div>
          <div>{children}</div>
        </div>
      </section>
    );
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="wrap scroll-mt-16 pt-14 lg:pt-20">
      {head}
      {children}
    </section>
  );
}

/** A page held by someone else, opened beside this one. The mark follows the last word, wherever the title breaks. */
export async function OutsideLink({ href, children }: { href: string; children: ReactNode }) {
  const { t } = await getI18n();
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="link link-quiet">
      <bdi>
        {children}
        <ExternalLink size={13} aria-hidden="true" className="ms-1.5 inline align-[-0.1em]" />
      </bdi>
      <span className="sr-only"> ({t("state.newTab")})</span>
    </a>
  );
}

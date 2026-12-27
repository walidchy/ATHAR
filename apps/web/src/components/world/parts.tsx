import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { getI18n } from "@/lib/server";

/** One part of a craft's page, under a rule and a title an address can point at. */
export function Section({
  id,
  title,
  body,
  children,
}: {
  id?: string;
  title: string;
  body?: string;
  children?: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-line pt-8">
      <h2 className="text-2xl">{title}</h2>
      {body && <p className="mt-2 max-w-[62ch] text-muted">{body}</p>}
      {children && <div className="mt-6">{children}</div>}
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

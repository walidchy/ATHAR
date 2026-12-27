import Link from "next/link";
import type { ReactNode } from "react";
import { TabRow } from "@/components/TabRow";

/**
 * A page that belongs to a small set, with the others beside it: a row to swipe on a phone,
 * a column on a wider screen. `here` is the address of the page being read.
 */
export function SidePage({
  label,
  pages,
  here,
  children,
}: {
  label: string;
  pages: readonly { href: string; name: string }[];
  here: string;
  children: ReactNode;
}) {
  return (
    <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-8 py-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:py-14">
      <nav aria-label={label} className="lg:sticky lg:top-24 lg:self-start">
        <p className="eyebrow mb-3 hidden lg:block">{label}</p>
        <TabRow className="tabs-side">
          {pages.map(({ href, name }) => (
            <li key={href}>
              <Link href={href} className="tab" aria-current={href === here ? "page" : undefined}>
                {name}
              </Link>
            </li>
          ))}
        </TabRow>
      </nav>
      {children}
    </div>
  );
}

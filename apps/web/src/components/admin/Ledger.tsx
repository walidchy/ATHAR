import type { ReactNode } from "react";
import { cx } from "@/lib/format";

/** Figures and facts set as a ledger: what is counted on one side, the figure on the other. */
export function Ledger({ className, children }: { className?: string; children: ReactNode }) {
  return <dl className={cx("divide-y divide-line border-y border-line", className)}>{children}</dl>;
}

/** A ledger under its own name. `after` follows it: the way to the whole of what it counts. */
export function LedgerSection({
  id,
  title,
  after,
  children,
}: {
  id: string;
  title: string;
  after?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="text-xl">
        {title}
      </h2>
      <Ledger className="mt-4">{children}</Ledger>
      {after && <p className="mt-3">{after}</p>}
    </section>
  );
}

/** One line of a ledger. `part` sets a line under the one it is a part of ("of which published"). */
export function Entry({ label, part = false, children }: { label: ReactNode; part?: boolean; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-x-6 py-2.5">
      <dt className={cx("min-w-0", part && "ps-5 text-muted")}>{label}</dt>
      <dd className="max-w-[60%] text-end font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

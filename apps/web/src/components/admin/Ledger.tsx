import type { ReactNode } from "react";
import { cx } from "@/lib/format";

/** Figures and facts set as a ledger: what is counted on one side, the figure on the other. */
export function Ledger({ className, children }: { className?: string; children: ReactNode }) {
  return <dl className={cx("divide-y divide-[var(--line)] border-y border-line", className)}>{children}</dl>;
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

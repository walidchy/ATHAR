import { Archive, Check, Hourglass, PencilLine, Undo2, type LucideIcon } from "lucide-react";
import { useT } from "@/i18n/client";
import { cx } from "@/lib/format";
import type { LessonStatus } from "@/lib/review";

const SIGN: Record<LessonStatus, LucideIcon> = {
  draft: PencilLine,
  review_required: Hourglass,
  changes_requested: Undo2,
  published: Check,
  archived: Archive,
};

/** Where a lesson stands for a reviewer, said in words; the sign beside them only repeats it. */
export function StatusMark({
  status,
  version,
  className,
}: {
  status: LessonStatus;
  version: number | null;
  className?: string;
}) {
  const { t } = useT();
  const Sign = SIGN[status] ?? Hourglass;
  return (
    <span
      className={cx("chip", className)}
      style={status === "published" ? { borderColor: "var(--ok)", color: "var(--ok)" } : undefined}
    >
      <Sign size={13} aria-hidden="true" />
      {t(`review.status.${status}`, { n: version ?? 0 })}
    </span>
  );
}

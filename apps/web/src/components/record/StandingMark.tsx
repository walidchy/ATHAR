import {
  Archive,
  Check,
  CirclePause,
  Hourglass,
  Lock,
  MessageSquareText,
  PencilLine,
  TriangleAlert,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { Star } from "@/components/Logo";
import type { Standing } from "@/lib/contribute";
import { cx } from "@/lib/format";

const LOOK: Record<Exclude<Standing, "working">, { icon: LucideIcon; tone?: "warn" | "ok" }> = {
  failed: { icon: TriangleAlert, tone: "warn" },
  stopped: { icon: CirclePause },
  held: { icon: Lock },
  draft: { icon: PencilLine },
  sent: { icon: Hourglass },
  back: { icon: MessageSquareText, tone: "warn" },
  published: { icon: Check, tone: "ok" },
  closed: { icon: Archive },
  withdrawn: { icon: Undo2 },
};

/** Where a recording stands, said in words; the sign beside them only repeats it. */
export function StandingMark({
  standing,
  label,
  className,
}: {
  standing: Standing;
  label: string;
  className?: string;
}) {
  if (standing === "working")
    return (
      <span className={cx("chip", className)}>
        <Star size={13} className="animate-spin text-[var(--env-accent)] [animation-duration:1.6s]" />
        {label}
      </span>
    );
  const { icon: Icon, tone } = LOOK[standing];
  return (
    <span
      className={cx("chip", className)}
      style={tone ? { borderColor: `var(--${tone})`, color: `var(--${tone})` } : undefined}
    >
      <Icon size={13} aria-hidden="true" />
      {label}
    </span>
  );
}

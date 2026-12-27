import Link from "next/link";
import type { CSSProperties } from "react";
import { StarMark } from "@/components/space/StarMark";
import { cx } from "@/lib/format";

export interface Step {
  href: string;
  title: string;
  /** what the step is and how long it takes */
  notes: string[];
  done: boolean;
}

/**
 * Steps in the order they are taken, as one course of stars joined by a line. A star is only drawn until its step
 * is done, then it is glazed in the colours of the craft: the learner's own wall is laid the same way.
 * `next` is the address of the step to take now; it is named, so the place to pick up again is found without counting.
 */
export function StarLine({
  steps,
  doneLabel,
  next,
  nextLabel,
  className,
}: {
  steps: Step[];
  doneLabel: string;
  next?: string | null;
  nextLabel?: string;
  className?: string;
}) {
  return (
    <ol className={cx("starline starline-across", className)} style={{ "--steps": steps.length } as CSSProperties}>
      {steps.map((step) => {
        const here = step.href === next;
        return (
          <li key={step.href}>
            <Link href={step.href} className="starline-step" aria-current={here ? "step" : undefined}>
              <StarMark state={step.done ? "laid" : "pencil"} />
              <span className="min-w-0">
                <span className="starline-name">{step.title}</span>
                <span className="mt-1 flex flex-wrap gap-x-3 text-sm text-current/80">
                  {step.done && <span className="font-semibold">{doneLabel}</span>}
                  {here && !step.done && <span className="font-semibold">{nextLabel}</span>}
                  {step.notes.map((note) => (
                    <span key={note}>{note}</span>
                  ))}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

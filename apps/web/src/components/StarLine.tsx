import Link from "next/link";
import { Said } from "@/components/learn/tongue";
import { StarMark } from "@/components/space/StarMark";
import { cx } from "@/lib/format";
import { rowsOf } from "@/lib/rows";

export interface Step {
  href: string;
  title: string;
  /** the language the title was written in, when it has one of its own */
  language?: string;
  /** what the step is and how long it takes */
  notes: string[];
  done: boolean;
  /** already in hand: the heart of its star is set */
  begun?: boolean;
}

/**
 * Steps in the order they are taken, as one course of stars joined by a line. A star is only drawn until its step
 * is done, then it is glazed in the colours of the craft: the learner's own wall is laid the same way.
 * `here` is the address of the step to take now, or of the page the line stands on; it is named, so the place is
 * found without counting.
 */
export function StarLine({
  steps,
  doneLabel,
  here,
  hereLabel,
  hereIs = "step",
  className,
}: {
  steps: Step[];
  doneLabel: string;
  here?: string | null;
  hereLabel?: string;
  hereIs?: "step" | "page";
  className?: string;
}) {
  return (
    <ol className={cx("starline starline-across", className)} style={rowsOf(steps.length)}>
      {steps.map((step) => {
        const at = step.href === here;
        return (
          <li key={step.href}>
            <Link href={step.href} className="starline-step" aria-current={at ? hereIs : undefined}>
              <StarMark state={step.done ? "laid" : step.begun ? "begun" : "pencil"} />
              <span className="min-w-0">
                <span className="starline-name">
                  <Said language={step.language}>{step.title}</Said>
                </span>
                <span className="mt-1 flex flex-wrap gap-x-3 text-sm text-current/80">
                  {at && <span className="font-semibold">{hereLabel}</span>}
                  {step.done && <span className="font-semibold">{doneLabel}</span>}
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

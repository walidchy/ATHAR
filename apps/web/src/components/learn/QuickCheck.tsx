"use client";

import { useId, useState } from "react";
import { Check, X } from "lucide-react";
import { Said, useTongue } from "@/components/learn/tongue";
import { useT } from "@/i18n/client";
import { cx } from "@/lib/format";
import type { Option } from "@/lib/learn";

/**
 * A question inside the lesson itself. Its answer travels with the page, so it tests the
 * reader and nothing else: no mark is kept and no skill moves.
 */
export function QuickCheck({
  check,
}: {
  check: { prompt: string; options: Option[]; answer: string; explain: string };
}) {
  const { t } = useT();
  const written = useTongue();
  const [picked, setPicked] = useState<string | null>(null);
  const right = picked === check.answer;
  const id = useId();
  return (
    <section className="panel p-5 sm:p-6" aria-labelledby={`${id}-q`}>
      <p id={`${id}-q`} className="display text-xl" {...written}>
        {check.prompt}
      </p>
      <div className="mt-4 grid gap-2" role="group" aria-labelledby={`${id}-q`}>
        {check.options.map((option) => {
          const on = picked === option.key;
          return (
            <button
              key={option.key}
              type="button"
              aria-pressed={on}
              onClick={() => setPicked(option.key)}
              className={cx("choice justify-between", on && (right ? "choice-right" : "choice-wrong"))}
            >
              <Said>{option.label}</Said>
              {on && (right ? <Check size={20} aria-hidden="true" /> : <X size={20} aria-hidden="true" />)}
            </button>
          );
        })}
      </div>
      <p className="mt-4 text-ui" aria-live="polite">
        {!picked ? (
          <span className="text-muted">{t("learn.block.checkHelp")}</span>
        ) : right ? (
          <>
            <strong>{t("learn.block.right")}</strong> <Said>{check.explain}</Said>
          </>
        ) : (
          t("learn.block.wrong")
        )}
      </p>
    </section>
  );
}

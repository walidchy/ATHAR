"use client";

import { useId, useState } from "react";
import { Plate } from "@/components/Plate";
import { useT } from "@/i18n/client";
import { hasHeart } from "@/lib/plates";
import type { Model } from "@/lib/studio";

/**
 * The plate of the model on the bench. Its rings can be put on one by one, in the order they are laid: the ones still
 * to come stay drawn, so that the eye finds where the next piece goes.
 */
export function ModelPlate({ model }: { model: Model }) {
  const { t } = useT();
  const id = useId();
  const steps = model.steps ?? [];
  const [laid, setLaid] = useState(steps.length);
  // the piece in the middle is not a ring
  const heart = hasHeart(model.picture) ? 1 : 0;
  const ring =
    laid > heart ? t("studio.book.ring", { n: laid - heart, of: steps.length - heart }) : t("studio.book.centre");
  const pieces = steps[laid - 1] ?? "";
  return (
    <div>
      <Plate
        picture={model.picture}
        laid={laid}
        label={`${t("studio.book.model")}: ${model.title}`}
        className="w-full"
      />
      {steps.length > 1 && (
        <>
          <p className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
            <label htmlFor={id} className="font-semibold">
              {ring}
            </label>
            <span className="text-muted">{pieces}</span>
          </p>
          <input
            id={id}
            type="range"
            min={1}
            max={steps.length}
            value={laid}
            onChange={(e) => setLaid(Number(e.target.value))}
            aria-valuetext={`${ring}: ${pieces}`}
            className="mt-1 w-full"
            style={{ accentColor: "var(--env-accent)" }}
          />
        </>
      )}
    </div>
  );
}

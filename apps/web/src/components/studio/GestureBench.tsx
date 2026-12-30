"use client";

import { GestureStage } from "@/components/studio/GestureStage";
import { useT } from "@/i18n/client";
import type { Asked, Point } from "@/lib/gesture";
import { READER_MB } from "@/lib/hands/reader";
import { PAINT } from "@/lib/paint";
import type { BenchProps } from "@/lib/studio";

/** The bench of an exercise done with the hand alone: the gesture is the work, and it is checked as it ends. */
export function GestureBench({ shop, challenge, state, set, check, busy }: BenchProps<{ trace?: Point[] }>) {
  const { t } = useT();
  return (
    <GestureStage
      asked={challenge.gesture as Asked}
      glaze={{
        one: shop.craft?.environment.accent ?? PAINT.terra,
        two: shop.craft?.environment.accent2 ?? PAINT.gold,
      }}
      done={state.trace}
      busy={busy}
      promise={t("studio.gesture.promise", { n: READER_MB })}
      onDone={(trace) => {
        const next = { trace };
        set(next);
        // the hands are away from the keyboard when the gesture ends: the check does not wait for a press
        check(next);
      }}
    />
  );
}

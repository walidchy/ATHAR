"use client";

import { Play } from "lucide-react";
import { useT } from "@/i18n/client";
import { clock } from "@/lib/format";

/** A moment of the recording. With a film to play it is a button that goes there; without, it is only read. */
export function Moment({ at, seek, className }: { at: number; seek?: (seconds: number) => void; className?: string }) {
  const { t } = useT();
  const time = clock(at);
  if (!seek)
    return (
      <span className={`text-sm tabular-nums text-muted ${className ?? ""}`} dir="ltr">
        {time}
      </span>
    );
  return (
    <button
      type="button"
      className={`chip tabular-nums ${className ?? ""}`}
      onClick={() => seek(at)}
      aria-label={t("record.bench.player.go", { time })}
    >
      <Play size={11} aria-hidden="true" />
      <span dir="ltr">{time}</span>
    </button>
  );
}

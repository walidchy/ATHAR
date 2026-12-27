"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { PlayerControl } from "@/components/learn/VideoPlayer";
import { Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import type { Recording } from "@/lib/contribute";

/**
 * The film or the voice being corrected. The lines and the steps send it to their moment.
 * A written account has nothing to play and is never given one.
 */
export function BenchPlayer({
  recording,
  working,
  control,
  version,
}: {
  recording: Recording;
  /** the server is still preparing the recording: a copy that is missing may yet come */
  working: boolean;
  control: RefObject<PlayerControl | null>;
  /** changes when the words were saved, so the captions are asked for again */
  version: number;
}) {
  const { t, tx } = useT();
  const media = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const wish = useRef<number | null>(null);
  // remembered with the copy it happened to, so a copy made again gets its chance
  const [broken, setBroken] = useState<string | null>(null);
  const src = recording.playback?.src ?? null;

  useEffect(() => {
    control.current = {
      seek: (seconds) => {
        const element = media.current;
        if (!element) return;
        // before the file has said how long it is, the moment is kept for when it does
        if (element.readyState < 1) wish.current = seconds;
        else element.currentTime = seconds;
        void element.play().catch(() => undefined);
      },
      now: () => media.current?.currentTime ?? 0,
    };
    return () => {
      control.current = null;
    };
  });

  if (!src)
    return working ? (
      <p role="status" className="panel p-4 text-sm text-muted">
        {t("record.bench.player.notYet")}
      </p>
    ) : null;
  if (broken === src) return <Notice tone="warn" title={t("record.bench.player.failed")} />;

  const ready = () => {
    if (wish.current === null || !media.current) return;
    media.current.currentTime = wish.current;
    wish.current = null;
  };
  const label = `${t("record.bench.player.title")}: ${recording.title}`;
  const voice = recording.transcript?.language ?? recording.language;

  return (
    <div className="bg-black">
      {recording.kind === "audio" ? (
        <div className="grid place-items-center px-4 py-8">
          <audio
            ref={media}
            controls
            preload="metadata"
            className="w-full"
            src={src}
            aria-label={label}
            onLoadedMetadata={ready}
            onError={() => setBroken(src)}
          />
        </div>
      ) : (
        <video
          ref={media}
          controls
          playsInline
          preload="metadata"
          className="aspect-video w-full"
          src={src}
          poster={recording.poster ?? undefined}
          aria-label={label}
          onLoadedMetadata={ready}
          onError={() => setBroken(src)}
        >
          {recording.captions && (
            <track
              key={version}
              kind="captions"
              src={`${recording.captions}?v=${version}`}
              srcLang={voice}
              label={tx(`record.create.file.languages.${voice}`, voice.toUpperCase())}
              default
            />
          )}
        </video>
      )}
    </div>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { useT } from "@/i18n/client";

/** YouTube's own player, on its address without cookies. Nothing is laid over it, and no corner is cut from it. */
export function YouTubeFrame({ address, title }: { address: string; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  // it opens because someone pressed play: the keyboard goes on inside it, on the same film
  useEffect(() => frame.current?.focus({ preventScroll: true }), []);
  return (
    <div className="aspect-video min-h-[200px] w-full bg-black">
      <iframe
        ref={frame}
        src={address}
        title={title}
        className="h-full w-full"
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
      />
    </div>
  );
}

/** The sign YouTube asks for beside its films, in one ink. */
export function YouTubeSign() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true" className="shrink-0">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  );
}

/** The way to a film's own page, marked as YouTube asks. */
export function YouTubeLink({ href }: { href: string }) {
  const { t } = useT();
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="link link-quiet gap-1.5">
      <YouTubeSign />
      {t("action.youtube")}
      <span className="sr-only"> ({t("state.newTab")})</span>
    </a>
  );
}

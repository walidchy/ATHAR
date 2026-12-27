"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { X } from "lucide-react";
import { useT } from "@/i18n/client";

/** Takes the keyboard to `to` when it is shown, and back to where it was when it goes. */
export function useVisit(to: RefObject<HTMLElement | null>) {
  const from = useRef<HTMLElement | null>(null);
  useEffect(() => {
    // kept from the first time: when React rehearses an effect in development, the keyboard is already here
    from.current ??= document.activeElement as HTMLElement | null;
    to.current?.focus();
    return () => {
      // the keyboard is nowhere when what held it has just gone; someone who has moved on is left alone
      if (document.activeElement === document.body) from.current?.focus();
    };
  }, [to]);
}

/** A sheet laid over the end of a bench: something to read, then to put away. */
export function Sheet({
  title,
  note,
  onClose,
  children,
}: {
  title: string;
  note?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useT();
  const close = useRef<HTMLButtonElement>(null);
  useVisit(close);
  return (
    <section
      aria-label={title}
      className="absolute inset-y-0 end-0 z-10 flex w-full max-w-md flex-col border-s border-line bg-card shadow-float"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onClose();
      }}
    >
      <div className="flex items-start justify-between gap-3 border-b border-line p-4">
        <div>
          <h2 className="text-lg">{title}</h2>
          {note && <p className="text-sm text-muted">{note}</p>}
        </div>
        <button ref={close} type="button" className="tool" onClick={onClose} aria-label={t("nav.close")}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
    </section>
  );
}

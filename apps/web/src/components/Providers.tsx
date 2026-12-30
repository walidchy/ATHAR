"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Sign, type Tone } from "@/components/Sign";
import { I18nProvider } from "@/i18n/client";
import type { Locale } from "@/i18n";
import { keepAnchors } from "@/lib/address";
import { AuthProvider } from "@/lib/auth";
import { chooseTheme, themeNow, watchTheme, type Theme } from "@/lib/choices";
import { useFreshPages } from "@/lib/fresh";
import type { User } from "@/lib/types";

interface Toast {
  id: number;
  text: string;
  tone: Tone;
}
const ToastContext = createContext<(text: string, tone?: Tone) => void>(() => undefined);
export const useToast = () => useContext(ToastContext);

/** The part of the page that fills the screen, when one does. A film, or a frame from elsewhere, holds nothing of the page. */
const fullNow = () => {
  const full = document.fullscreenElement;
  return full instanceof HTMLMediaElement || full instanceof HTMLIFrameElement ? null : full;
};
function watchFull(changed: () => void) {
  document.addEventListener("fullscreenchange", changed);
  return () => document.removeEventListener("fullscreenchange", changed);
}

const ThemeContext = createContext<{ theme: Theme; setTheme: (t: Theme) => void }>({
  theme: "light",
  setTheme: () => undefined,
});
export const useTheme = () => useContext(ThemeContext);

/** Whether the page on screen stands for an address that does not exist. */
const MissingContext = createContext<{ missing: boolean; setMissing: (value: boolean) => void }>({
  missing: false,
  setMissing: () => undefined,
});
export const useMissing = () => useContext(MissingContext).missing;

/** Rendered by the not-found page, so the header does not offer to come back to it after signing in. */
export function MissingPage() {
  const { setMissing } = useContext(MissingContext);
  useEffect(() => {
    setMissing(true);
    return () => setMissing(false);
  }, [setMissing]);
  return null;
}

export function Providers({
  locale,
  messages,
  user,
  theme,
  children,
}: {
  locale: Locale;
  messages: unknown;
  user: User | null;
  theme?: Theme;
  children: ReactNode;
}) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(1);
  const toast = useCallback((text: string, tone: Tone = "ok") => {
    const id = next.current++;
    setToasts((list) => [...list.slice(-2), { id, text, tone }]);
    window.setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 4200);
  }, []);

  // the server only knows a stored choice; with none, the script in <head> has followed the system by now
  const current = useSyncExternalStore(watchTheme, themeNow, () => theme ?? "light");
  const themeValue = useMemo(() => ({ theme: current, setTheme: chooseTheme }), [current]);

  useEffect(() => {
    // The worker shows a page of its own when the network does not answer (public/sw.js). Not
    // while developing, where it would stand between the browser and a server that keeps changing.
    // A browser may refuse it, in a private window for one: the app is the same without it.
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  useEffect(keepAnchors, []);
  useFreshPages();

  const [missing, setMissing] = useState(false);
  const missingValue = useMemo(() => ({ missing, setMissing }), [missing]);

  // What the page says for a moment is laid over its lower edge. A page that keeps a bar of buttons along that
  // edge says how tall the bar is, in `--lower-bar`, and it is said above the bar. It asks for nothing, so a
  // press goes through it to what lies under.
  const said = (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-[calc(1rem+var(--lower-bar,0px))] z-[80] flex flex-col items-center gap-2 px-4"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="rise flex max-w-md gap-2.5 bg-fg px-4 py-2.5 text-sm font-medium text-bg shadow-float"
        >
          <span className="mt-px shrink-0" style={{ color: `var(--toast-${t.tone})` }}>
            <Sign tone={t.tone} size={18} />
          </span>
          {t.text}
        </div>
      ))}
    </div>
  );
  // A browser draws nothing outside the part that fills the screen. A bench in full screen takes what is said
  // in with it: a star earned there is not earned in silence.
  const full = useSyncExternalStore(watchFull, fullNow, () => null);

  return (
    <I18nProvider locale={locale} messages={messages}>
      <AuthProvider initial={user}>
        <ThemeContext.Provider value={themeValue}>
          <ToastContext.Provider value={toast}>
            <MissingContext.Provider value={missingValue}>{children}</MissingContext.Provider>
            {full ? createPortal(said, full) : said}
          </ToastContext.Provider>
        </ThemeContext.Provider>
      </AuthProvider>
    </I18nProvider>
  );
}

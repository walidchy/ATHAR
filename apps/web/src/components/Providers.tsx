"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { I18nProvider } from "@/i18n/client";
import type { Locale } from "@/i18n";
import { AuthProvider } from "@/lib/auth";
import type { User } from "@/lib/types";

type Tone = "ok" | "warn" | "info";
interface Toast {
  id: number;
  text: string;
  tone: Tone;
}
const ToastContext = createContext<(text: string, tone?: Tone) => void>(() => undefined);
export const useToast = () => useContext(ToastContext);

type Theme = "light" | "dark";
const ThemeContext = createContext<{ theme: Theme; setTheme: (t: Theme) => void }>({
  theme: "light",
  setTheme: () => undefined,
});
export const useTheme = () => useContext(ThemeContext);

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

  const [current, setCurrent] = useState<Theme>(theme ?? "light");
  useEffect(() => {
    // no stored choice: the inline script in <head> already followed the system
    const applied = document.documentElement.dataset.theme;
    if (applied === "dark" || applied === "light") setCurrent(applied);
  }, []);
  const setTheme = useCallback((value: Theme) => {
    document.documentElement.dataset.theme = value;
    document.cookie = `athar_theme=${value}; path=/; max-age=31536000; samesite=lax`;
    setCurrent(value);
  }, []);
  const themeValue = useMemo(() => ({ theme: current, setTheme }), [current, setTheme]);

  return (
    <I18nProvider locale={locale} messages={messages}>
      <AuthProvider initial={user}>
        <ThemeContext.Provider value={themeValue}>
          <ToastContext.Provider value={toast}>
            {children}
            <div
              className="pointer-events-none fixed inset-x-0 bottom-4 z-[80] flex flex-col items-center gap-2 px-4"
              aria-live="polite"
            >
              {toasts.map((t) => (
                <div
                  key={t.id}
                  className="rise pointer-events-auto max-w-md bg-[var(--fg)] px-4 py-2.5 text-sm font-medium text-[var(--bg)] shadow-lg"
                  style={{
                    borderInlineStart: `4px solid ${t.tone === "warn" ? "#E08A6A" : t.tone === "ok" ? "#7DBFA8" : "#D48E27"}`,
                  }}
                >
                  {t.text}
                </div>
              ))}
            </div>
          </ToastContext.Provider>
        </ThemeContext.Provider>
      </AuthProvider>
    </I18nProvider>
  );
}

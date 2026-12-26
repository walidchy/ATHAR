"use client";

import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { DIR, translate, type Locale, type Vars } from "@/i18n";
import type { Key } from "@/i18n/messages";

interface I18n {
  locale: Locale;
  dir: "ltr" | "rtl";
  t: (key: Key, vars?: Vars) => string;
  /** For keys built at run time (a level, a family…): returns `fallback` when the key is unknown. */
  tx: (key: string, fallback?: string, vars?: Vars) => string;
}

const Context = createContext<I18n | null>(null);
const Words = createContext<{ locale: Locale; messages: Record<string, unknown> } | null>(null);

/**
 * The root layout gives the locale and the words every screen shares.
 * A page adds its own words by nesting another provider: see `Words`.
 */
export function I18nProvider({
  locale,
  messages,
  children,
}: {
  locale?: Locale;
  messages: unknown;
  children: ReactNode;
}) {
  const parent = useContext(Words);
  const at = locale ?? parent?.locale ?? "en";
  const words = useMemo(
    () => ({ locale: at, messages: { ...(parent?.messages ?? {}), ...(messages as Record<string, unknown>) } }),
    [at, parent, messages],
  );
  const t = useCallback((key: Key, vars?: Vars) => translate(words.messages, key, vars), [words]);
  const tx = useCallback(
    (key: string, fallback?: string, vars?: Vars) => {
      const found = translate(words.messages, key, vars);
      return found === key ? (fallback ?? key) : found;
    },
    [words],
  );
  const value = useMemo(() => ({ locale: at, dir: DIR[at], t, tx }), [at, t, tx]);
  return (
    <Words.Provider value={words}>
      <Context.Provider value={value}>{children}</Context.Provider>
    </Words.Provider>
  );
}

export function useT(): I18n {
  const value = useContext(Context);
  if (!value) throw new Error("useT needs the I18nProvider of the root layout");
  return value;
}

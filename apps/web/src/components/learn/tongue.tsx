"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useT } from "@/i18n/client";
import { tongue, type Tongue } from "@/lib/learn";

const Written = createContext<Tongue>({});

/**
 * Says in which language the words under it were written. A recording is taught in the
 * language it was made in, so a lesson is often not in the language of the page around it:
 * its words are then marked, to be read aloud right and laid out in their own direction.
 */
export function TongueScope({ language, children }: { language: string; children: ReactNode }) {
  const { locale } = useT();
  return <Written.Provider value={tongue(language, locale)}>{children}</Written.Provider>;
}

/** For a block of the lesson's own words: spread it on the element that holds them. */
export const useTongue = () => useContext(Written);

/**
 * A few of the lesson's words inside a line of the page: kept together, so their punctuation stays with them.
 * `language` is for words that carry their own, such as the title a practitioner gave a gesture.
 */
export function Said({ children, language }: { children: ReactNode; language?: string | null }) {
  const scope = useContext(Written);
  const { locale } = useT();
  const { lang } = language ? tongue(language, locale) : scope;
  return lang ? <bdi lang={lang}>{children}</bdi> : <>{children}</>;
}

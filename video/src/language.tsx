/** The language of a film: its words, its voice, its recordings, and the side a line starts from. */
import { createContext, type ReactNode, useContext } from "react";
import { AbsoluteFill } from "remotion";
import { WORDS } from "./words";

export type Language = keyof typeof WORDS;
export const LANGUAGES = Object.keys(WORDS) as Language[];

const LanguageContext = createContext<Language>("en");
export const useLanguage = () => useContext(LanguageContext);
export const useWords = () => WORDS[useLanguage()];
/** Arabic is read from the right: the pages of ATHAR are turned over for it, and so is what the film lays on them. */
export const useMirrored = () => useLanguage() === "ar";

export const Spoken = ({ language, children }: { language: Language; children: ReactNode }) => (
  <LanguageContext value={language}>
    <AbsoluteFill lang={language} dir={language === "ar" ? "rtl" : "ltr"}>
      {children}
    </AbsoluteFill>
  </LanguageContext>
);

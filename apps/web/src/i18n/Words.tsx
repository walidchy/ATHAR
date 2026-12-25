import type { ReactNode } from "react";
import { I18nProvider } from "@/i18n/client";
import { wordsOf, type Namespace } from "@/i18n/messages";
import { getLocale } from "@/lib/server";

/** Sends the words of these parts of the dictionary to the browser, for the client components inside. */
export async function Words({ of, children }: { of: readonly Namespace[]; children: ReactNode }) {
  return <I18nProvider messages={wordsOf(await getLocale(), of)}>{children}</I18nProvider>;
}

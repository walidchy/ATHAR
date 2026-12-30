import { LOCALES, pickLocale, type Locale, type Paths, type Picked } from "@/i18n";
import { admin } from "./admin";
import { atlas } from "./atlas";
import { auth } from "./auth";
import { beside } from "./beside";
import { common } from "./common";
import { figure } from "./figure";
import { films } from "./films";
import { landing } from "./landing";
import { learn } from "./learn";
import { pages } from "./pages";
import { record } from "./record";
import { review } from "./review";
import { space } from "./space";
import { studio } from "./studio";
import { world } from "./world";

export const MESSAGES = {
  ...common,
  landing,
  atlas,
  world,
  studio,
  auth,
  figure,
  films,
  learn,
  space,
  beside,
  pages,
  record,
  review,
  admin,
} as const;

export type Messages = Picked<typeof MESSAGES>;
export type Key = Paths<Messages>;
export type Namespace = keyof typeof MESSAGES;

/** Sent with every page: the header, the footer and the words every screen shares. */
export const BASE = Object.keys(common) as Namespace[];

const picked = new Map<Locale, Messages>();
export function messagesFor(locale: Locale): Messages {
  if (!picked.has(locale)) picked.set(locale, pickLocale(MESSAGES, locale));
  return picked.get(locale)!;
}

/** The parts of the dictionary a page sends to the browser. */
export function wordsOf(locale: Locale, names: readonly Namespace[]): Record<string, unknown> {
  const all = messagesFor(locale) as Record<string, unknown>;
  return { ...Object.fromEntries(names.map((name) => [name, all[name]])), $locale: locale };
}

export { LOCALES };

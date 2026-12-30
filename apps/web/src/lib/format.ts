import type { Locale } from "@/i18n";

const TAG: Record<Locale, string> = { en: "en-GB", fr: "fr-FR", ar: "ar-MA" };

/**
 * Dates are written in UTC. The server and the browser must write the same day, or a page drawn
 * on the server is redrawn with another date once it reaches the reader. A region's zone would
 * not do: its offset comes from the time-zone data each side ships, and Morocco's has changed.
 */
const ZONE = "UTC";

/** "27 Dec 2026", "27 déc. 2026", "27 دجنبر 2026": the month in words, where the short form of ar-MA is all figures. */
export function formatDate(value: string | number | Date | null | undefined, locale: Locale, withTime = false): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(TAG[locale], {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    numberingSystem: "latn",
    timeZone: ZONE,
  }).format(date);
}

/** "2026-06" → "June 2026". Anything else is returned as it came. */
export function formatMonth(value: string, locale: Locale): string {
  const found = /^(\d{4})-(\d{2})$/.exec(value);
  if (!found) return value;
  return new Intl.DateTimeFormat(TAG[locale], {
    month: "long",
    year: "numeric",
    numberingSystem: "latn",
    timeZone: "UTC",
  }).format(Date.UTC(Number(found[1]), Number(found[2]) - 1, 1));
}

/** 75 → "1:15", 3725 → "1:02:05" */
export function clock(seconds: number | null | undefined): string {
  const total = Math.max(0, Math.floor(seconds ?? 0));
  const h = Math.floor(total / 3600);
  const mm = Math.floor((total % 3600) / 60);
  const ss = String(total % 60).padStart(2, "0");
  return h ? `${h}:${String(mm).padStart(2, "0")}:${ss}` : `${mm}:${ss}`;
}

export function number(value: number, locale: Locale, digits = 0): string {
  return new Intl.NumberFormat(TAG[locale], { maximumFractionDigits: digits, numberingSystem: "latn" }).format(value);
}

/** A share between 0 and 1 as a percentage with one decimal at most: 0.818 is "81.8%", "81,8 %" in French. */
export function share(rate: number, locale: Locale): string {
  return new Intl.NumberFormat(TAG[locale], {
    style: "percent",
    maximumFractionDigits: 1,
    numberingSystem: "latn",
  }).format(rate);
}

/** "a, b and c", joined as the reader's language joins a list. */
export function listOf(items: string[], locale: Locale): string {
  return new Intl.ListFormat(TAG[locale], { style: "long", type: "conjunction" }).format(items);
}

/** A word that starts a line of its own: in a list of choices, at the head of a row. */
export const capital = (word: string): string => word.charAt(0).toLocaleUpperCase() + word.slice(1);

/** An amount in US dollars, the currency the model providers bill in. */
export function dollars(value: number, locale: Locale): string {
  return new Intl.NumberFormat(TAG[locale], {
    style: "currency",
    currency: "USD",
    currencyDisplay: "narrowSymbol",
    numberingSystem: "latn",
  }).format(value);
}

/** A sum in the money it was paid in, written as the reader's language writes it. */
export function money(value: number, currency: string, locale: Locale): string {
  return new Intl.NumberFormat(TAG[locale], {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    numberingSystem: "latn",
  }).format(value);
}

/**
 * A code or a figure that reads left to right whatever the sentence around it: after Arabic
 * letters "2026-12" is otherwise drawn as "12-2026".
 */
export const ltr = (text: string | number): string => `\u2066${text}\u2069`;

/** A name put inside a sentence keeps its own direction, whatever language either is in. */
export const apart = (text: string | undefined): string => `\u2068${text ?? ""}\u2069`;

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

/** Letters only: no case, no accents, no Arabic vowel marks or hamzas, so a search finds what was meant. */
export const fold = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u064b-\u0655\u0670\u0640]/g, "")
    .toLowerCase();

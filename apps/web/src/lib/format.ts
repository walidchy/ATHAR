import type { Locale } from "@/i18n";

const TAG: Record<Locale, string> = { en: "en-GB", fr: "fr-FR", ar: "ar-MA" };

export function formatDate(value: string | number | Date | null | undefined, locale: Locale, withTime = false): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(
    TAG[locale],
    withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" },
  ).format(date);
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

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

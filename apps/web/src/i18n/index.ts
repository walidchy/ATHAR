export const LOCALES = ["en", "fr", "ar"] as const;
export type Locale = (typeof LOCALES)[number];
export const DIR: Record<Locale, "ltr" | "rtl"> = { en: "ltr", fr: "ltr", ar: "rtl" };
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", fr: "Français", ar: "العربية" };

/** One sentence in the three languages of the interface: English, French, Arabic. */
export type Triple = readonly [string, string, string];
export const m = (en: string, fr: string, ar: string): Triple => [measured(en), measured(bound(fr)), measured(ar)];

/** French sets a space before ? ! : ; and %, and inside « ». A line must not break there. */
export const bound = (text: string): string => text.replace(/ (?=[?!:;»%])|(?<=«) /g, "\u00a0");

/** A number keeps its unit beside it: "15 mm" does not end one line and begin the next. */
export const measured = (text: string): string =>
  text.replace(/(?<=[\d}]) (?=(?:mm|min|s|MB|Mo|مم|د|ث)(?!\p{L}))/gu, "\u00a0");

type Tree = { readonly [key: string]: Tree | Triple };
export type Picked<T> = { [K in keyof T]: T[K] extends Triple ? string : Picked<T[K]> };
export type Paths<T> = { [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}` }[keyof T & string];

export function pickLocale<T extends Tree>(tree: T, locale: Locale): Picked<T> {
  const at = LOCALES.indexOf(locale);
  const walk = (node: Tree | Triple): unknown =>
    Array.isArray(node) ? node[at] : Object.fromEntries(Object.entries(node as Tree).map(([k, v]) => [k, walk(v)]));
  return { ...(walk(tree) as Picked<T>), $locale: locale };
}

export type Vars = Record<string, string | number>;

const FORM = /^(zero|one|two|few|many|other):/;

/**
 * A sentence that changes with a number is written once per form the language needs:
 * "one:{n} lesson|other:{n} lessons". Arabic names up to five forms. The number is `n`.
 */
function agree(text: string, n: number, locale: string): string {
  const forms = new Map<string, string>();
  for (const part of text.split("|")) {
    const found = FORM.exec(part);
    if (found) forms.set(found[1], part.slice(found[0].length));
  }
  if (forms.size === 0) return text;
  return forms.get(new Intl.PluralRules(locale).select(n)) ?? forms.get("other") ?? [...forms.values()].pop()!;
}

export function translate(messages: unknown, key: string, vars?: Vars): string {
  let node: unknown = messages;
  for (const part of key.split(".")) node = (node as Record<string, unknown> | undefined)?.[part];
  if (typeof node !== "string") return key;
  if (!vars) return node;
  const text =
    typeof vars.n === "number" && node.includes("|")
      ? agree(node, vars.n, String((messages as { $locale?: string }).$locale ?? "en"))
      : node;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole));
}

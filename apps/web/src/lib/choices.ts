/**
 * What a visitor chose for themselves: the language and the theme. Both are kept in cookies, so that
 * the server writes the page in them from the first byte.
 */
export type Theme = "light" | "dark";

export const LOCALE_COOKIE = "athar_locale";
export const THEME_COOKIE = "athar_theme";

const YEAR = 31_536_000;
const remember = (cookie: string, value: string) => {
  document.cookie = `${cookie}=${value}; path=/; max-age=${YEAR}; samesite=lax`;
};

/** The page has to be read again to change language: this only says in which one. */
export const rememberLocale = (locale: string) => remember(LOCALE_COOKIE, locale);

/** The theme on the page is the one written on <html>, whoever wrote it: the server, the script in <head> or a button. */
export const themeNow = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

export function chooseTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  remember(THEME_COOKIE, theme);
}

export function watchTheme(changed: () => void) {
  const watcher = new MutationObserver(changed);
  watcher.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => watcher.disconnect();
}

import { cookies, headers } from "next/headers";
import { LOCALES, translate, type Locale, type Vars } from "@/i18n";
import { messagesFor, type Key } from "@/i18n/messages";
import { LOCALE_COOKIE, THEME_COOKIE, type Theme } from "@/lib/choices";
import type { User } from "@/lib/types";

const API = (process.env.ATHAR_API_URL ?? "http://127.0.0.1:8010").replace(/\/$/, "");
const SESSION = process.env.SESSION_COOKIE_NAME ?? "athar_session";

/** The public address of this install, for what has to name it in full: the sitemap, a shared link. */
export const SITE = (process.env.ATHAR_SITE_URL ?? "http://localhost:3010").replace(/\/$/, "");

export async function getLocale(): Promise<Locale> {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (chosen && (LOCALES as readonly string[]).includes(chosen)) return chosen as Locale;
  const accepted = ((await headers()).get("accept-language") ?? "").toLowerCase();
  for (const part of accepted.split(",")) {
    const code = part.trim().slice(0, 2);
    if ((LOCALES as readonly string[]).includes(code)) return code as Locale;
  }
  return "en";
}

export async function getI18n() {
  const locale = await getLocale();
  const messages = messagesFor(locale);
  return { locale, messages, t: (key: Key, vars?: Vars) => translate(messages, key, vars) };
}

export async function getTheme(): Promise<Theme | undefined> {
  const value = (await cookies()).get(THEME_COOKIE)?.value;
  return value === "light" || value === "dark" ? value : undefined;
}

/**
 * Reads the API for the first paint. `status` is 0 when the API could not be reached.
 * With `asUser`, the visitor's session is passed on, so the answer is theirs alone.
 */
export async function serverRead<T>(
  path: string,
  { asUser = false }: { asUser?: boolean } = {},
): Promise<{ data: T | null; status: number }> {
  const session = asUser ? (await cookies()).get(SESSION)?.value : undefined;
  const headers = { "x-athar-lang": await getLocale(), ...(session ? { authorization: `Bearer ${session}` } : {}) };
  // These are reads, so one more try is safe when the first never got an answer.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(`${API}/api/v1${path}`, {
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      return { data: response.ok ? ((await response.json()) as T) : null, status: response.status };
    } catch {
      if (attempt === 0) await new Promise((r) => setTimeout(r, 200));
    }
  }
  return { data: null, status: 0 };
}

/** The same read when the page only needs to know whether it got data. */
export async function serverApi<T>(path: string, options: { asUser?: boolean } = {}): Promise<T | null> {
  return (await serverRead<T>(path, options)).data;
}

export async function serverUser(): Promise<User | null> {
  if (!(await cookies()).get(SESSION)?.value) return null;
  return (await serverApi<{ user: User | null }>("/auth/me", { asUser: true }))?.user ?? null;
}

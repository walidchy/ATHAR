/** The door of the site: where signing in may lead, and what a field must hold before it is sent. */

/** Where a visitor lands after signing in when they came from nowhere in particular. */
export const HOME = "/dashboard";

/** The pages a signed-in visitor is turned away from: nobody is sent back to them after signing in. */
const DOOR = /^\/(login|register|forgot-password|reset-password)(\/|\?|#|$)/;

/**
 * The page to open after signing in. Only a path on this site is ever followed:
 * an address that could leave it ("//elsewhere", "/\elsewhere", a full URL) is dropped.
 */
export function safeNext(value: unknown, fallback: string = HOME): string {
  if (typeof value !== "string" || value.length > 600) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback;
  if (DOOR.test(value)) return fallback;
  return value;
}

/** The sign-in address that brings the visitor back to `path` afterwards. */
export const signInHref = (path: string, page: "login" | "register" = "login"): string => {
  const next = safeNext(path, "");
  return next ? `/${page}?next=${encodeURIComponent(next)}` : `/${page}`;
};

export const PASSWORD_MIN = 10;
export const NAME_MIN = 2;

/** Loose on purpose: the server has the last word, this only catches a slip of the hand. */
export const looksLikeEmail = (value: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());

/** A single-use link carries its token after '#', so it never reaches a server log. */
export function tokenFromHash(hash: string): string | null {
  const token = hash.replace(/^#/, "").trim();
  return /^[A-Za-z0-9_\-.~]{20,128}$/.test(token) ? token : null;
}

export interface DemoAccount {
  email: string;
  password: string;
  name: string;
  roles: string[];
}

/** What the API says this install does: `GET /auth/options`. */
export interface DoorOptions {
  /** a mail server is set, so a link can really be sent */
  mail: boolean;
  /** a language model is connected, so a question to the mentor may be sent to it */
  model: boolean;
  demo: DemoAccount[];
}

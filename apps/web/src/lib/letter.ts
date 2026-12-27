import type { World } from "@/lib/types";

/** What brings someone to write: the question a craft still asks, a film of it, or a fact to correct. */
export type Reason = "answer" | "film" | "fact";

/** The way to the contact page from the place where something is missing or wrong. */
export function contactHref(craft?: string, reason?: Exclude<Reason, "answer">): string {
  const query = new URLSearchParams();
  if (craft) query.set("about", craft);
  if (reason) query.set("for", reason);
  return query.size ? `/contact?${query}` : "/contact";
}

/** What the page was opened for: what its address says, as far as the craft allows it. A film needs no craft. */
export function reasonFor(wanted: unknown, craft: Pick<World, "open_questions"> | null): Reason | null {
  if (wanted === "film") return "film";
  if (!craft) return null;
  return wanted === "fact" || !craft.open_questions.length ? "fact" : "answer";
}

/** The letter as it is begun: what it is about, then each thing asked, with room to answer under it. */
export const letterBody = (about: string[], asked: string[]): string =>
  [...about, "", ...asked.flatMap((line) => [line, "", ""])].join("\n").trimStart();

/** The address that begins a letter in the reader's own mail program, its lines parted the way mail parts them. */
export const mailto = (to: string, subject: string, body = ""): string =>
  `mailto:${to}?subject=${encodeURIComponent(subject)}` +
  (body ? `&body=${encodeURIComponent(body.replace(/\n/g, "\r\n"))}` : "");

/** Learning beside a practitioner: a place in a workshop, a request for it, and the notebook the two of them keep. */
import type { Standing } from "@/lib/contribute";
import type { KeptPiece } from "@/lib/space";
import type { Environment } from "@/lib/types";

/** The languages a place is taught in: Darija and Tamazight first, as in most workshops. */
export type Spoken = "ary" | "zgh" | "ar" | "fr" | "en" | "es";
export type Pay = "stipend" | "none" | "fee" | "agree";
export type Currency = "MAD" | "EUR" | "USD";
/** The moneys a payment is written down in, the dirham first. */
export const CURRENCIES: readonly Currency[] = ["MAD", "EUR", "USD"];
export type PlaceStatus = "submitted" | "approved" | "declined" | "closed" | "suspended";
export type RequestStatus = "sent" | "accepted" | "declined" | "withdrawn" | "ended";
/** The two people of a request. */
export type Side = "learner" | "practitioner";

/** What a place is made of: `GET /apprenticeships/form`. */
export interface PlaceForm {
  crafts: { slug: string; name: string }[];
  languages: Spoken[];
  pays: Pay[];
  currencies: Currency[];
  most_places: number;
}

/** A place as everybody reads it. How to reach its practitioner is not in it. */
export interface Place {
  id: string;
  craft: { slug: string; name: string };
  environment: Environment;
  /** the name learners read: a person's, or a workshop's */
  maker: string;
  /** a town, never a street */
  city: string;
  languages: Spoken[];
  teaches: string;
  asks: string;
  rhythm: string;
  places: number;
  /** how many of them nobody has yet */
  left: number;
  pay: Pay;
  pay_note: string;
  /** the language its practitioner wrote it in */
  language: string;
  status: PlaceStatus;
  /** opened from a demonstration account: nobody teaches there */
  is_sample: boolean;
  /** read by everybody, and taking requests */
  shown: boolean;
  created_at: string;
  decided_at: string | null;
}

/** What its practitioner and the reviewers read as well. */
export interface OwnPlace extends Place {
  contact: string;
  review_note: string;
  /** somebody learns or has learned there: the notebook is theirs too, so the place is closed and never deleted */
  shared: boolean;
}

/** A request, as one of its two people reads it. */
export interface PlaceRequest {
  id: string;
  status: RequestStatus;
  /** which of the two the reader is */
  role: Side;
  learner: string;
  message: string;
  answer: string;
  created_at: string;
  decided_at: string | null;
  ended_at: string | null;
  opening: Place;
  /** how to reach the learner: theirs to read again, and the practitioner's once the answer is yes */
  reach: string | null;
  /** how to reach the practitioner, once the answer is yes */
  contact: string | null;
}

export type EntryKind = "note" | "piece" | "remark" | "payment";

/** A line of a notebook. */
export interface Entry {
  id: string;
  kind: EntryKind;
  by: Side;
  mine: boolean;
  text: string;
  /** the piece a remark stands under */
  parent: string | null;
  /** the work itself; gone when its maker has deleted it since */
  piece: KeptPiece | null;
  amount: number | null;
  currency: Currency | null;
  /** a day, as 2026-12-29 */
  paid_on: string | null;
  payer: Side | null;
  /** when the other person said that it did happen */
  confirmed_at: string | null;
  created_at: string;
}

/** What the two say was paid, by one of them, in one money. */
export interface Paid {
  currency: Currency;
  payer: Side;
  /** what both agree on */
  agreed: number;
  /** what only one of them has said so far */
  said: number;
}

/** A request with the notebook that follows a yes: `GET /apprenticeships/requests/{id}`. */
export interface Notebook extends PlaceRequest {
  entries: Entry[];
  paid: Paid[];
  /** the learner's kept pieces, to choose one to show */
  pieces: { id: string; title: string }[];
}

/** A place with what its reader may do there: `GET /apprenticeships/{id}`. */
export type PlacePage = (Place | OwnPlace) & {
  own: boolean;
  /** what this practitioner has already handed down on ATHAR */
  works: {
    lessons: { slug: string; title: string }[];
    gestures: { title: string; language: string; workshop: string; exercise: string }[];
  };
  /** the reader's own request for it */
  request: PlaceRequest | null;
  /** the reviewers already have a report from this reader */
  reported: boolean;
};

/** `GET /apprenticeships`. */
export interface PlaceList {
  openings: Place[];
  crafts: { slug: string; name: string; count: number }[];
}

/** `GET /apprenticeships/mine`. */
export interface Mine {
  openings: (OwnPlace & { waiting: number })[];
  received: PlaceRequest[];
  sent: PlaceRequest[];
}

/** A place that waits for a reviewer, with the account it came from. */
export interface WaitingPlace extends OwnPlace {
  contributor: string;
  /** the reviewer opened it: someone else has to decide */
  own: boolean;
}

/** What somebody told the reviewers about a place. */
export interface PlaceReport {
  id: string;
  reason: string;
  created_at: string;
  /** nobody, once the account it came from is gone */
  reporter: string | null;
  opening: OwnPlace;
  contributor: string;
  own: boolean;
}

/** The sign of a recording that stands at the same point. */
export const PLACE_SIGN: Record<PlaceStatus, Standing> = {
  submitted: "sent",
  approved: "published",
  declined: "back",
  closed: "closed",
  suspended: "stopped",
};
export const REQUEST_SIGN: Record<RequestStatus, Standing> = {
  sent: "sent",
  accepted: "published",
  declined: "back",
  withdrawn: "withdrawn",
  ended: "closed",
};

/** The two of them write to each other from the yes until one of them ends it; what was written stays after. */
export const together = (status: RequestStatus): boolean => status === "accepted" || status === "ended";

export const LIMITS = {
  maker: { min: 2, max: 160 },
  city: { min: 2, max: 80 },
  teaches: { min: 40, max: 1500 },
  asks: { min: 0, max: 800 },
  rhythm: { min: 4, max: 200 },
  pay_note: { min: 0, max: 300 },
  contact: { min: 5, max: 200 },
  message: { min: 40, max: 1500 },
  reach: { min: 5, max: 200 },
  reason: { min: 20, max: 1500 },
  answer: { min: 0, max: 800 },
  line: { min: 1, max: 1500 },
} as const;

/**
 * A telephone number, a mailbox or a site. In what everybody reads of a place the server refuses one: how to reach a
 * practitioner is told to the learners they have said yes to. This catches it before the form leaves.
 */
const REACH = /@|https?:\/\/|www\.|(?:\d[\s.\-/]?){8,}/;
/** A day written in figures has as many of them as a short telephone number, and is none. */
const DAY = /(^|[^\d/.\-])(?:\d{1,2}[/.\-]\d{1,2}[/.\-]\d{2,4}|\d{4}[/.\-]\d{1,2}[/.\-]\d{1,2})(?![/.\-]?\d)/g;
export const tellsReach = (text: string): boolean => REACH.test(text.replace(DAY, "$1 "));

const NUMBER = /((?:\+|\()?\d[\d \u00a0.\-/()]*\d)/;
/**
 * A way to reach somebody, cut at its numbers: words, number, words, number, so that every other part is a number.
 * A telephone number typed in groups, inside words that run right to left, is otherwise drawn with its groups in
 * reverse, "0600 000 001" as "001 000 0600": the page gives each number a direction of its own.
 */
export const numbersIn = (text: string): string[] => text.split(NUMBER);

export interface PlaceDraft {
  craft: string;
  maker: string;
  city: string;
  languages: Spoken[];
  teaches: string;
  asks: string;
  rhythm: string;
  places: string;
  pay: Pay;
  pay_note: string;
  contact: string;
  own: boolean;
  agreed: boolean;
}
export type PlaceField = keyof Omit<PlaceDraft, "pay">;
/** nothing there, too little of it, or a way to reach somebody where everybody reads */
export type Fault = "missing" | "short" | "reach";
export type Faults<Field extends string> = Partial<Record<Field, Fault>>;

/** The fields of the form, in its order: the first one at fault takes the keyboard. */
export const PLACE_FIELDS: readonly PlaceField[] = [
  "craft",
  "maker",
  "city",
  "languages",
  "teaches",
  "asks",
  "rhythm",
  "places",
  "pay_note",
  "contact",
  "own",
  "agreed",
];

const written = (text: string, { min }: { min: number }): Fault | undefined =>
  text.trim().length === 0 && min > 0 ? "missing" : text.trim().length < min ? "short" : undefined;

/** How many learners at a time: a whole number the server takes. */
export function placesOf(text: string, most: number): number | null {
  const count = /^\d{1,3}$/.test(text.trim()) ? Number(text.trim()) : NaN;
  return count >= 1 && count <= most ? count : null;
}

/** What is wrong with a place before it is sent, field by field. The server checks the same, and decides. */
export function checkPlace(draft: PlaceDraft, most: number): Faults<PlaceField> {
  const faults: Faults<PlaceField> = {};
  const note = (field: PlaceField, fault: Fault | undefined | false) => {
    if (fault) faults[field] = fault;
  };
  note("craft", !draft.craft && "missing");
  note("languages", draft.languages.length === 0 && "missing");
  note("places", placesOf(draft.places, most) === null && "missing");
  note("contact", written(draft.contact, LIMITS.contact));
  note("own", !draft.own && "missing");
  note("agreed", !draft.agreed && "missing");
  for (const field of ["maker", "city", "teaches", "asks", "rhythm", "pay_note"] as const)
    note(field, written(draft[field], LIMITS[field]) ?? (tellsReach(draft[field]) && "reach"));
  return faults;
}

export interface AskDraft {
  message: string;
  reach: string;
  adult: boolean;
}
export type AskField = keyof AskDraft;
export const ASK_FIELDS: readonly AskField[] = ["message", "reach", "adult"];

export function checkAsk(draft: AskDraft): Faults<AskField> {
  const faults: Faults<AskField> = {};
  const [message, reach] = [written(draft.message, LIMITS.message), written(draft.reach, LIMITS.reach)];
  if (message) faults.message = message;
  if (reach) faults.reach = reach;
  if (!draft.adult) faults.adult = "missing";
  return faults;
}

/** The most the server writes down as one payment. */
export const MOST_PAID = 1_000_000;

/**
 * A sum as people type it: "1200", "1 200,50", "1200.5". Nothing for what is not a sum, for more than two decimals,
 * and for what the server would not take.
 */
export function amountOf(text: string): number | null {
  const plain = text
    .trim()
    .replace(/[\s\u00a0\u202f]/g, "")
    .replace(",", ".");
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(plain)) return null;
  const amount = Number(plain);
  return amount > 0 && amount <= MOST_PAID ? amount : null;
}

/** A day as 2026-12-29, some days from another. */
const dayFrom = (day: string, days: number): string => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

/** The days a payment may be written for: three years back, and tomorrow for whoever writes from further east. */
export const payDays = (today: string): { first: string; last: string } => ({
  first: dayFrom(today, -366 * 3),
  last: dayFrom(today, 1),
});

export function checkPayment(draft: { amount: string; paid_on: string }, today: string): ("amount" | "day")[] {
  const { first, last } = payDays(today);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(draft.paid_on) && draft.paid_on >= first && draft.paid_on <= last;
  return [...(amountOf(draft.amount) === null ? (["amount"] as const) : []), ...(day ? [] : (["day"] as const))];
}

/** Why the server refused, when it named its reason: `problem`, and the field it is about. */
export function refusalOf(detail: unknown): { problem: string; field?: string } | null {
  if (!detail || typeof detail !== "object") return null;
  const { problem, field } = detail as { problem?: unknown; field?: unknown };
  if (typeof problem !== "string") return null;
  return typeof field === "string" ? { problem, field } : { problem };
}

/** The lines of a notebook as they are read: each piece with the remarks under it, in the order they were written. */
export function threads(entries: readonly Entry[]): { entry: Entry; remarks: Entry[] }[] {
  const under = new Map<string, Entry[]>();
  for (const entry of entries)
    if (entry.kind === "remark" && entry.parent) under.set(entry.parent, [...(under.get(entry.parent) ?? []), entry]);
  return entries
    .filter((entry) => entry.kind !== "remark")
    .map((entry) => ({ entry, remarks: under.get(entry.id) ?? [] }));
}

/** May the reader take this line out? The server has the last word: it refuses what the other has built on. */
export const erasable = (entry: Entry, remarks: readonly Entry[]): boolean =>
  entry.mine && entry.confirmed_at === null && remarks.every((remark) => remark.mine);

export const placeHref = (id: string) => `/apprenticeships/${id}`;
export const notebookHref = (id: string) => `/apprenticeships/notebook/${id}`;

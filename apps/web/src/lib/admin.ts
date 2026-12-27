import type { Job } from "@/lib/contribute";
import type { LessonStatus } from "@/lib/review";
import type { Locale } from "@/i18n";
import { fold } from "@/lib/format";
import { LEVELS, type CraftCard, type Level } from "@/lib/types";

/** The pages of the administration, in the order of the column that stands beside them. */
export const ADMIN_PAGES = [
  ["/admin", "overview"],
  ["/admin/people", "people"],
  ["/admin/sources", "sources"],
  ["/admin/catalogue", "catalogue"],
  ["/admin/knowledge", "knowledge"],
  ["/admin/jobs", "jobs"],
  ["/admin/system", "system"],
  ["/admin/audit", "audit"],
] as const;
export type AdminSection = (typeof ADMIN_PAGES)[number][1];

/* ------------------------------------------------------------------ overview */

export interface Overview {
  people: { accounts: number; active_this_week: number; new_this_week: number };
  atlas: { crafts: number; by_level: Record<Level, number>; nominations_waiting: number };
  content: {
    courses_published: number;
    courses_waiting: number;
    recordings: number;
    recordings_published: number;
    workshops: number;
  };
  learning: {
    enrollments: number;
    lessons_completed: number;
    quiz_attempts: number;
    quiz_passed: number;
    challenges_tried: number;
    challenges_passed: number;
  };
  tutor: {
    questions: number;
    not_in_sources: number;
    closest_passage_only: number;
    marked_helpful: number;
    marked_unhelpful: number;
  };
  jobs: Partial<Record<Job["status"], number>>;
}

export interface Waiting {
  what: "worker" | "stopped" | "lessons" | "crafts";
  count: number;
  href: string;
}

/** What waits for a person, the most pressing first. An empty list means nothing does. */
export function waiting(overview: Overview, system: Pick<SystemInfo, "worker">): Waiting[] {
  const list: Waiting[] = [];
  // recordings pile up unprepared while the worker is down: nothing else on this list moves without it
  if (system.worker.enabled && !system.worker.alive) list.push({ what: "worker", count: 1, href: "/admin/system" });
  const stopped = overview.jobs.failed ?? 0;
  if (stopped) list.push({ what: "stopped", count: stopped, href: "/admin/jobs" });
  if (overview.content.courses_waiting)
    list.push({ what: "lessons", count: overview.content.courses_waiting, href: "/review" });
  if (overview.atlas.nominations_waiting)
    list.push({ what: "crafts", count: overview.atlas.nominations_waiting, href: "/review#crafts" });
  return list;
}

/** The four levels of the wall with the share of the crafts that stand at each, in percent. */
export function levelRows(byLevel: Partial<Record<Level, number>>): { level: Level; count: number; share: number }[] {
  const total = LEVELS.reduce((sum, level) => sum + (byLevel[level] ?? 0), 0);
  return LEVELS.map((level) => {
    const count = byLevel[level] ?? 0;
    return { level, count, share: total ? (100 * count) / total : 0 };
  });
}

export type SizeUnit = "B" | "KB" | "MB" | "GB" | "TB";
const SIZE_UNITS: readonly SizeUnit[] = ["B", "KB", "MB", "GB", "TB"];

/** A number of bytes in the unit a person reads, counted in steps of 1024 as a file manager does. */
export function size(bytes: number): [number, SizeUnit] {
  let value = Math.max(0, bytes);
  let at = 0;
  while (value >= 1024 && at < SIZE_UNITS.length - 1) {
    value /= 1024;
    at += 1;
  }
  return [at === 0 ? value : Math.round(value * 10) / 10, SIZE_UNITS[at]];
}

/* ------------------------------------------------------------------ accounts */

export type Role = "learner" | "artisan" | "reviewer" | "admin";
/** The roles someone can be given. Everyone is a learner: the server puts it back whatever is sent. */
export const GRANTABLE = ["artisan", "reviewer", "admin"] as const satisfies readonly Role[];

export interface Account {
  id: string;
  email: string;
  full_name: string;
  roles: Role[];
  is_active: boolean;
  email_verified: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface AccountDraft {
  roles: Role[];
  is_active: boolean;
}

export const draftOf = (account: Account): AccountDraft => ({
  roles: GRANTABLE.filter((role) => account.roles.includes(role)),
  is_active: account.is_active,
});

/** Nobody locks themselves out: an administrator keeps their own access and their own sign-in. */
export const locksOut = (account: Account, me: string | undefined, draft: AccountDraft): boolean =>
  account.id === me && (!draft.is_active || !draft.roles.includes("admin"));

export function accountChanged(account: Account, draft: AccountDraft): boolean {
  const before = draftOf(account);
  return (
    before.is_active !== draft.is_active ||
    before.roles.join() !== GRANTABLE.filter((r) => draft.roles.includes(r)).join()
  );
}

export const accountBody = (draft: AccountDraft) => ({
  roles: ["learner", ...GRANTABLE.filter((role) => draft.roles.includes(role))],
  is_active: draft.is_active,
});

/* ------------------------------------------------------------------- sources */

export const RIGHTS = [
  "EMBED_ONLY",
  "AUTHORIZED_TRANSCRIPT",
  "AUTHORIZED_PROCESSING",
  "AUTHORIZED_TRAINING",
  "PUBLIC_DOMAIN",
  "REVIEW_REQUIRED",
  "RESTRICTED",
] as const;
export type Rights = (typeof RIGHTS)[number];
export type SourceKind = "video" | "audio" | "transcript" | "youtube" | "document";
export const SOURCE_KINDS: readonly SourceKind[] = ["video", "audio", "transcript", "youtube", "document"];

export interface SourceRow {
  id: string;
  kind: SourceKind;
  title: string;
  creator: string;
  url: string;
  license: string;
  language: string;
  rights_status: Rights;
  duration_seconds: number | null;
  external_id: string;
  is_fixture: boolean;
  attribution: string;
  /** the slug of its craft */
  craft: string | null;
  /** our own words about a film or a page, in the reader's language when they exist in it */
  about: string;
  /** false for a film YouTube no longer has, or no longer lets anyone embed */
  available: boolean;
  /** when YouTube was last asked about a film */
  checked_at: string | null;
  /** only a recording is reviewed: a link is marked approved the day it is registered */
  review_status: "pending" | "approved" | "rejected" | "withdrawn";
  processing_status: string;
  allow_processing: boolean;
  allow_publication: boolean;
  allow_training: boolean;
  created_at: string;
}

/**
 * The statuses a source of this kind can be given. A video on someone else's platform can only
 * be shown, and a page of the web has nothing to transcribe or to process.
 */
export function rightsFor(kind: SourceKind): readonly Rights[] {
  if (kind === "youtube") return ["EMBED_ONLY", "REVIEW_REQUIRED", "RESTRICTED"];
  if (kind === "document") return ["EMBED_ONLY", "PUBLIC_DOMAIN", "REVIEW_REQUIRED", "RESTRICTED"];
  return RIGHTS;
}

/** What to call a source. YouTube's title is forgotten a month after its last answer: our words and the address stay. */
export const nameOfSource = (source: Pick<SourceRow, "about" | "title" | "url">): string =>
  source.about || source.title || source.url;

/** A source that came with the content files is changed there: the server refuses to delete it. */
export const fromFiles = (source: Pick<SourceRow, "external_id">): boolean => source.external_id.startsWith("ref:");

/** A recording someone sent, as opposed to a link to a page or to a video kept elsewhere. */
export const isRecording = (source: Pick<SourceRow, "kind">): boolean =>
  source.kind === "video" || source.kind === "audio" || source.kind === "transcript";

/** A source found by our words, its title, its author or its craft. */
export function findSources<T extends Pick<SourceRow, "about" | "title" | "creator" | "craft">>(
  sources: T[],
  query: string,
  craftName: (slug: string) => string | undefined,
): T[] {
  const wanted = fold(query.trim());
  if (!wanted) return sources;
  return sources.filter((source) =>
    [source.about, source.title, source.creator, source.craft && craftName(source.craft)].some((text) =>
      fold(text ?? "").includes(wanted),
    ),
  );
}

/** What someone has to settle comes first: a film that has left YouTube has left its craft's page with it. */
export const lostFirst = <T extends Pick<SourceRow, "kind" | "available">>(sources: T[]): T[] => {
  const lost = (source: T) => source.kind === "youtube" && !source.available;
  return [...sources.filter(lost), ...sources.filter((source) => !lost(source))];
};

/** A film that is on its craft's page: one that YouTube still shows. */
export const isFilm = (source: Pick<SourceRow, "kind" | "available">): boolean =>
  source.kind === "youtube" && source.available;

/**
 * What giving a source this status does at once, beyond the status itself.
 *
 * A link is only ever shown or not: `shown` puts it on its craft's page, `hidden` takes it off.
 * A recording has more to lose: `stops` ends any preparation and takes its passages from the
 * mentor, `held` also stops it being played and closes its bench while its lesson stays, and
 * `offline` takes down the lesson as well. `none` changes nothing by itself.
 */
export function rightsEffect(
  kind: SourceKind,
  next: Rights,
): "none" | "shown" | "hidden" | "stops" | "held" | "offline" {
  const kept = next === "RESTRICTED" || next === "REVIEW_REQUIRED";
  if (!isRecording({ kind })) return kept ? "hidden" : "shown";
  if (next === "RESTRICTED") return "offline";
  if (next === "REVIEW_REQUIRED") return "held";
  return next === "EMBED_ONLY" ? "stops" : "none";
}

export interface ReferenceDraft {
  craft_slug: string;
  title: string;
  creator: string;
  url: string;
  language: "en" | "fr" | "ar";
  license: string;
  rights_status: Rights;
}

export const emptyReference = (): ReferenceDraft => ({
  craft_slug: "",
  title: "",
  creator: "",
  url: "",
  language: "fr",
  license: "",
  rights_status: "EMBED_ONLY",
});

/** What a link can be registered as. The statuses that allow processing are for files their owner uploads. */
export const REFERENCE_RIGHTS = ["EMBED_ONLY", "PUBLIC_DOMAIN", "REVIEW_REQUIRED"] as const satisfies readonly Rights[];

const YOUTUBE = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))[A-Za-z0-9_-]{11}/;
export const isYouTube = (url: string): boolean => YOUTUBE.test(url);

export type ReferenceProblem = "craft_slug" | "title" | "creator" | "url" | "rights_status";

/** What a link must hold before it is sent. The server has the last word on the address. */
export function checkReference(draft: ReferenceDraft): ReferenceProblem[] {
  const problems: ReferenceProblem[] = [];
  if (!draft.craft_slug) problems.push("craft_slug");
  if (draft.title.trim().length < 2) problems.push("title");
  if (draft.creator.trim().length < 2) problems.push("creator");
  if (!/^https?:\/\/[^\s/]+\.[^\s/]+/i.test(draft.url.trim())) problems.push("url");
  // a video on YouTube stays its owner's: it can be shown through their player and nothing more
  else if (isYouTube(draft.url) && draft.rights_status === "PUBLIC_DOMAIN") problems.push("rights_status");
  return problems;
}

export const referenceBody = (draft: ReferenceDraft) => ({
  ...draft,
  title: draft.title.trim(),
  creator: draft.creator.trim(),
  url: draft.url.trim(),
  license: draft.license.trim(),
});

/* --------------------------------------------------------------------- films */

/** A film found on YouTube, with the names of the crafts it is already beside. */
export interface FoundFilm {
  id: string;
  url: string;
  title: string;
  channel: string;
  seconds: number;
  published: string;
  open_licence: boolean;
  beside: string[];
}

const COUNTRY: Record<Locale, string> = { ar: "المغرب", fr: "Maroc", en: "Morocco" };

/** What to ask YouTube for: the craft's name with its country. "Silk buttons" alone finds shirts and saris. */
export const filmWords = (craft: Pick<CraftName, "names"> | undefined, language: Locale): string => {
  const name = craft?.names[language];
  return name ? `${name.replace(/[(),،]+/g, " ")} ${COUNTRY[language]}`.replace(/\s+/g, " ").trim() : "";
};

/** Why YouTube gave no answer, in the server's words: each has a sentence of its own. */
export const FILM_TROUBLES = ["no_key", "refused", "quota", "unreachable"] as const;
/** The voices a film can be marked with. One nobody has listened to is marked with none, and the page claims none. */
export const VOICES = ["ar", "fr", "en", "zgh"] as const;

export interface FilmDraft {
  about: string;
  spoken: "" | (typeof VOICES)[number];
  subtitles: "" | Locale;
}

export const emptyFilm: FilmDraft = { about: "", spoken: "", subtitles: "" };

/** A film is only ever shown in YouTube's player. Its title and its publisher are written again by the server. */
export const filmBody = (craft: string, film: FoundFilm, draft: FilmDraft) => ({
  craft_slug: craft,
  title: film.title.slice(0, 200),
  creator: film.channel.slice(0, 160),
  url: film.url,
  language: draft.spoken,
  subtitles: draft.subtitles,
  about: draft.about.trim(),
  rights_status: "EMBED_ONLY",
});

/* ---------------------------------------------------------------------- jobs */

export interface JobRow extends Job {
  source_id: string;
  source_title: string;
}

/** The states of a preparation, in the order it goes through them. */
export const JOB_STATUS = [
  "queued",
  "running",
  "completed",
  "failed",
  "cancelled",
] as const satisfies readonly Job["status"][];

export const isLive = (job: Pick<Job, "status">): boolean => job.status === "queued" || job.status === "running";

/**
 * What an administrator can do to a preparation. One that finished is left alone: its stages are
 * kept, so running it again would do nothing, and its author corrects the draft on the workbench.
 */
export function jobMoves(job: Pick<Job, "status" | "cancel_requested">): { stop: boolean; again: boolean } {
  return { stop: isLive(job) && !job.cancel_requested, again: job.status === "failed" || job.status === "cancelled" };
}

/* ----------------------------------------------------------------- knowledge */

export interface IndexStatus {
  embedder: string;
  chunks: number;
  embedded: number;
  by_kind: Record<string, number>;
}

export interface Rates {
  answerable: number;
  unanswerable: number;
  retrieval: { hit_at_1: number; hit_at_3: number; mrr: number };
  answerable_outcomes: Record<
    "answered" | "closest_shown" | "refused" | "answered_wrong_passage" | "closest_wrong_passage",
    number
  >;
  unanswerable_outcomes: Record<"refused_correctly" | "shown_as_closest" | "wrongly_answered", number>;
}

export interface Miss {
  lang: string;
  q: string;
  outcome: string;
  rank?: number;
  passage?: string;
  cosine: number | null;
  words: number | null;
}

export interface Evaluation {
  ran_at: string;
  dataset: string;
  embedder: string;
  index: IndexStatus;
  overall: Rates;
  by_language: Record<string, Rates>;
  misses: Miss[];
}

export interface Knowledge {
  index: IndexStatus;
  evaluation: Evaluation | null;
  unanswered: { question: string; times: number; last: string }[];
}

/** Passages written by another engine than the one that answers today cannot be searched until the index is rebuilt. */
export const indexBehind = (index: IndexStatus): boolean => index.embedded < index.chunks;

/** A measure taken with another engine, or on another set of passages, says nothing of today's answers. */
export const measureIsOld = ({ index, evaluation }: Pick<Knowledge, "index" | "evaluation">): boolean =>
  evaluation !== null && (evaluation.embedder !== index.embedder || evaluation.index.chunks !== index.chunks);

/* ----------------------------------------------------------------- catalogue */

export interface CourseRow {
  id: string;
  slug: string;
  title: string;
  status: LessonStatus;
  origin: string;
  version: number | null;
  craft: string;
  languages: string[];
  updated_at: string;
  learners: number;
}

export type CraftRow = CraftCard & CraftName & { is_published: boolean };
/** A craft as the forms about sources need it: what to call it here, and its name in each language it has one in. */
export type CraftName = Pick<CraftCard, "slug" | "name"> & { names: Partial<Record<Locale, string>> };

export interface WorkshopRow {
  id: string;
  slug: string;
  kind: string;
  title: string;
  description: string;
  limitation: string;
  is_published: boolean;
  from_recording: boolean;
  sessions: number;
  passed: number;
}

/** A craft found by any of its names, its place or its family, whatever the case or the accents typed. */
export function findCrafts<T extends Pick<CraftCard, "name" | "native_name" | "place" | "slug">>(
  crafts: T[],
  query: string,
): T[] {
  const wanted = fold(query.trim());
  if (!wanted) return crafts;
  return crafts.filter((craft) =>
    [craft.name, craft.native_name, craft.place, craft.slug].some((text) => fold(text ?? "").includes(wanted)),
  );
}

/* -------------------------------------------------------------------- system */

export interface Engines {
  answers: string;
  embeddings: string;
  speech: string | null;
}

export interface SystemInfo {
  environment: string;
  python: string;
  database: string;
  schema_revision: string | null;
  worker: { enabled: boolean; alive: boolean; concurrency: number };
  storage: { recordings_bytes: number; disk_free_bytes: number };
  engines: Engines;
  mail: "smtp" | "outbox only";
  settings: {
    max_upload_mb: number;
    max_video_minutes: number;
    ai_daily_budget_usd: number;
    tutor_questions_per_hour: number;
    session_hours: number;
    cookie_secure: boolean;
    demo_accounts: boolean;
    youtube_api: boolean;
  };
  films: { shown: number; unavailable: number; last_checked: string | null };
}

export type SystemConcern = "worker" | "mail" | "cookie" | "speech" | "youtube" | "films";

/**
 * What an operator should know about this install before anything else. On a development
 * install, mail kept in the outbox and a cookie sent over plain HTTP are how it is meant to run.
 */
export function concerns(system: SystemInfo): SystemConcern[] {
  const live = system.environment === "production";
  const list: SystemConcern[] = [];
  if (system.worker.enabled && !system.worker.alive) list.push("worker");
  if (live && system.mail !== "smtp") list.push("mail");
  if (live && !system.settings.cookie_secure) list.push("cookie");
  if (!system.engines.speech) list.push("speech");
  if (system.films.shown && !system.settings.youtube_api) list.push("youtube");
  if (system.films.unavailable) list.push("films");
  return list;
}

export interface AiUsage {
  window_days: number;
  budget_usd_per_day: number;
  spent_last_24h_usd: number;
  engines: Engines;
  rows: {
    provider: string;
    model: string;
    operation: string;
    calls: number;
    input_tokens: number;
    output_tokens: number;
    cost_usd: number;
    avg_ms: number;
    failed: number;
  }[];
}

export interface Mail {
  id: string;
  to: string;
  subject: string;
  status: string;
  error: string;
  created_at: string;
  /** only on a development install: it holds a sign-in link */
  body: string | null;
}

/* --------------------------------------------------------------------- audit */

export interface AuditEntry {
  id: string;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  /** The name of what the entry is about, as it is today. Null once that has been deleted, and for what has no name. */
  subject: string | null;
  actor: string | null;
  details: Record<string, unknown> | null;
  at: string;
}

/** The families of actions the log can be narrowed to: each is the prefix the server filters on. */
export const AUDIT_AREAS = [
  "auth",
  "user",
  "contribution",
  "course",
  "nomination",
  "craft",
  "source",
  "workshop",
  "job",
  "knowledge",
] as const;
export type AuditArea = (typeof AUDIT_AREAS)[number];

/** How many entries the log shows at first and adds each time it is asked for older ones. */
export const AUDIT_STEP = 100;
/** The furthest back the server reads the log in one answer. */
export const AUDIT_MAX = 500;

export const auditPath = (area: AuditArea | "", limit: number): string =>
  `/admin/audit?limit=${limit}${area ? `&action=${area}.` : ""}`;

/**
 * What was recorded with an action, as pairs to print. Empty values are left out, a list of plain
 * values is written as a list, and anything deeper is written as it was stored.
 */
export function detailPairs(details: Record<string, unknown> | null): [string, string][] {
  const plain = (value: unknown) => value === null || typeof value !== "object";
  return Object.entries(details ?? {})
    .filter(([, value]) => value !== null && value !== undefined && value !== "")
    .map(([key, value]) => [
      key,
      Array.isArray(value) && value.every(plain)
        ? value.join(", ")
        : typeof value === "object"
          ? JSON.stringify(value)
          : String(value),
    ]);
}

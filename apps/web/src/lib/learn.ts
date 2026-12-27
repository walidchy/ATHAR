/**
 * What the lesson pages read from the API, and the small decisions they take with it:
 * where a learner picks a course up again, when an answer may be sent, which words of a
 * recording are being spoken. Kept free of React so every rule can be tested.
 */
import { fold } from "@/lib/format";
import { PAINT } from "@/lib/paint";
import type { Citation, Environment, SourceCard } from "@/lib/types";

// -------------------------------------------------------------------- courses

export interface CourseProgress {
  percent: number;
  completed_lessons: string[];
  last_lesson_id: string | null;
  completed: boolean;
}

export interface CourseItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  difficulty: string;
  minutes: number;
  lesson_count: number;
  languages: string[];
  /** the language the words of this course came in: the reader's when it exists, else the nearest one */
  served_language: string;
  /** editorial: written by the team from public sources · recording: drafted from a contributor's recording */
  origin: string;
  /** the recording came from a demonstration account: it is a sample, never a practitioner's work */
  is_sample: boolean;
  version: number;
  workshop_slug: string | null;
  craft_id: string;
  /** the lessons in order: any of them can be opened from a list of courses */
  outline: { id: string; slug: string; title: string; minutes: number }[];
  progress: CourseProgress | null;
}

export interface CourseLesson {
  id: string;
  slug: string;
  title: string;
  summary: string;
  minutes: number;
  has_video: boolean;
  figure: string | null;
  workshop: { slug: string; challenge: string } | null;
  has_quiz: boolean;
}

/** The craft a course belongs to, with the workshop its pages are shown in. */
export interface CraftRef {
  slug: string;
  name: string;
  family: string;
  environment: Environment;
}

/** A course that belongs to no craft is shown in ATHAR's own colours. */
export const HOUSE: Environment = {
  key: "athar",
  label: "",
  bench: "",
  accent: PAINT.green,
  accent2: PAINT.gold,
  surface: "#EFE6D6",
  deep: PAINT.char,
  ink: "#26231F",
  pattern: "khatam",
};

/** Only a web address is turned into a link: a source's address is data somebody typed. */
export const webLink = (url: string | null | undefined): string | null =>
  url && /^https?:\/\//i.test(url.trim()) ? url.trim() : null;

export interface CourseDetail extends CourseItem {
  objectives: string[];
  safety_notice: string;
  craft: CraftRef | null;
  modules: { id: string; title: string; lessons: CourseLesson[] }[];
  sources: SourceCard[];
  bookmarked: boolean;
}

export const lessonHref = (course: string, lesson: string) => `/learn/${course}/${lesson}`;

/** What words need when they are not in the language of the page: their language, and a direction read from their own letters. */
export interface Tongue {
  lang?: string;
  dir?: "auto";
}

export function tongue(language: string | null | undefined, locale: string): Tongue {
  return !language || language === locale ? {} : { lang: language, dir: "auto" };
}

/** Where a course comes from, as the pages name it. A sample is never called a practitioner's recording. */
export function originOf(course: { origin: string; is_sample?: boolean }): "editorial" | "recording" | "sample" {
  if (course.origin !== "recording") return "editorial";
  return course.is_sample ? "sample" : "recording";
}

/**
 * The lesson a learner opens from the course page. Someone who has begun goes back to the
 * lesson they were last in if it is unfinished, otherwise to the first unfinished one after it.
 */
export function resume(
  lessons: readonly { id: string; slug: string }[],
  progress: CourseProgress | null,
): { slug: string; state: "start" | "continue" | "again" } | null {
  if (lessons.length === 0) return null;
  const done = new Set(progress?.completed_lessons ?? []);
  if (!progress || (done.size === 0 && !progress.last_lesson_id)) return { slug: lessons[0].slug, state: "start" };
  if (lessons.every((lesson) => done.has(lesson.id))) return { slug: lessons[0].slug, state: "again" };
  const last = lessons.findIndex((lesson) => lesson.id === progress.last_lesson_id);
  const order = last < 0 ? lessons : [...lessons.slice(last), ...lessons.slice(0, last)];
  return { slug: order.find((lesson) => !done.has(lesson.id))!.slug, state: "continue" };
}

// -------------------------------------------------------------------- lessons

export interface Option {
  key: string;
  label: string;
}

export type Block =
  | { type: "text"; heading?: string; body: string }
  | { type: "figure"; figure: string; caption: string }
  | { type: "check"; prompt: string; options: Option[]; answer: string; explain: string }
  | { type: "workshop"; slug: string; challenge: string; body: string }
  | { type: "terms"; ids: string[]; terms: { id: string; name: string }[] }
  /** one step of a recording, in the words that were said: `keyframe` is a picture of that moment */
  | {
      type: "clip";
      step: string;
      title: string;
      body: string;
      start_seconds: number;
      end_seconds: number;
      keyframe: string | null;
      tools: string[];
      materials: string[];
    }
  /** said: a warning spoken in the recording, at that second · lexicon: one written by people for a tool or a material */
  | { type: "warning"; body: string; origin?: "said" | "lexicon"; at_seconds?: number };

export interface Segment {
  start: number;
  end: number;
  text: string;
}

export interface LessonVideo {
  source: SourceCard;
  src: string | null;
  poster: string | null;
  captions: string | null;
  youtube_id: string | null;
  duration_seconds: number;
  language: string;
  transcript: Segment[];
}

export interface LessonCitation extends SourceCard {
  note: string;
  start_seconds: number | null;
}

export interface LessonPage {
  id: string;
  slug: string;
  title: string;
  summary: string;
  minutes: number;
  position: number;
  total: number;
  served_language: string;
  blocks: Block[];
  chapters: { title: string; start_seconds: number }[];
  video: LessonVideo | null;
  workshop: { slug: string; challenge: string } | null;
  quiz_id: string | null;
  /** null for a visitor. `quiz_passed` is null when the lesson has no quiz. */
  progress: { completed: boolean; playback_seconds: number; quiz_passed: boolean | null } | null;
  bookmarked: boolean;
  citations: LessonCitation[];
  previous: { slug: string; title: string } | null;
  next: { slug: string; title: string } | null;
  course: {
    slug: string;
    id: string;
    title: string;
    craft: CraftRef | null;
    lessons: (CourseLesson & { done: boolean })[];
  };
}

/**
 * The lesson to open after this one: the next in order or, at the end of the course, the first one left unfinished.
 * `finished` is null for a visitor: nothing is kept of what they read, so nothing is called unfinished.
 */
export function following<L extends { id: string }>(
  lessons: readonly L[],
  here: string,
  finished: ReadonlySet<string> | null,
): { lesson: L; left: boolean } | null {
  const next = lessons[lessons.findIndex((lesson) => lesson.id === here) + 1];
  if (next) return { lesson: next, left: false };
  const left = finished && lessons.find((lesson) => lesson.id !== here && !finished.has(lesson.id));
  return left ? { lesson: left, left: true } : null;
}

/** A lesson text as its paragraphs: a blank line separates two. */
export const paragraphs = (body: string): string[] =>
  body
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);

/** Whether a title is only the beginning, or a piece, of the words it stands over. */
export function repeats(title: string, body: string): boolean {
  const plainly = (text: string) => fold(text).replace(/\s+/g, " ").trim();
  return plainly(body).includes(plainly(title.replace(/…\s*$/, "")));
}

// ---------------------------------------------------------------------- quiz

export type QuestionType = "number" | "single" | "true_false" | "match" | "multiple" | "order";

export interface Question {
  id: string;
  type: QuestionType;
  prompt: string;
  options: Option[];
  unit: string;
  figure: string | null;
  /** match only: the right-hand side, in an order that gives nothing away */
  targets?: Option[];
}

export interface Quiz {
  id: string;
  title: string;
  passing_score: number;
  best_score: number | null;
  questions: Question[];
}

/** One answer as it is sent: a key or a typed number, a list of keys, or key → target key. */
export type Answer = string | string[] | Record<string, string>;

export interface Marked {
  correct: boolean;
  solution: string[];
  explanation: string;
  evidence_seconds: number | null;
}

export interface QuizResult {
  score: number;
  passed: boolean;
  correct: number;
  total: number;
  results: (Marked & { question_id: string })[];
  course_percent: number | null;
  earned: string[];
}

/** The answer a question starts with. An order question starts as the server shuffled it. */
export function blank(question: Question): Answer {
  if (question.type === "order") return question.options.map((option) => option.key);
  if (question.type === "multiple") return [];
  if (question.type === "match") return {};
  return "";
}

const NUMBER = /^[-+]?\d+(?:[.,]\d+)?$/;

/** Whether an answer says enough to be marked. Whether it is right is the server's business. */
export function ready(question: Question, answer: Answer | undefined): boolean {
  const keys = new Set(question.options.map((option) => option.key));
  switch (question.type) {
    case "number":
      return typeof answer === "string" && NUMBER.test(answer.trim());
    case "single":
    case "true_false":
      return typeof answer === "string" && keys.has(answer);
    case "multiple":
      return Array.isArray(answer) && answer.length > 0 && answer.every((key) => keys.has(key));
    case "order":
      return (
        Array.isArray(answer) &&
        answer.length === keys.size &&
        new Set(answer).size === keys.size &&
        answer.every((key) => keys.has(key))
      );
    case "match": {
      if (typeof answer !== "object" || answer === null || Array.isArray(answer)) return false;
      const targets = new Set((question.targets ?? []).map((target) => target.key));
      return question.options.every((option) => targets.has((answer as Record<string, string>)[option.key]));
    }
    default:
      return false;
  }
}

/** A list with one item moved one place up (-1) or down (+1). Out of range leaves it as it is. */
export function moved<T>(list: readonly T[], index: number, by: -1 | 1): T[] {
  const to = index + by;
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return [...list];
  const next = [...list];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

/**
 * Answers put aside in the browser while a visitor signs in. Only what still fits the quiz is
 * taken back: the page is public and the stash could hold anything.
 */
export function restored(raw: string | null, questions: readonly Question[]): Record<string, Answer> {
  let stash: unknown;
  try {
    stash = raw ? JSON.parse(raw) : null;
  } catch {
    return {};
  }
  if (typeof stash !== "object" || stash === null || Array.isArray(stash)) return {};
  const kept: Record<string, Answer> = {};
  for (const question of questions) {
    const answer = (stash as Record<string, unknown>)[question.id];
    const shaped =
      typeof answer === "string"
        ? answer.length <= 40
        : Array.isArray(answer)
          ? answer.length <= 40 && answer.every((key) => typeof key === "string")
          : typeof answer === "object" &&
            answer !== null &&
            Object.values(answer).every((key) => typeof key === "string");
    if (!shaped) continue;
    // a half-filled answer is welcome back; a shape the question cannot take is not
    const fits =
      question.type === "number" || question.type === "single" || question.type === "true_false"
        ? typeof answer === "string"
        : question.type === "match"
          ? !Array.isArray(answer) && typeof answer === "object"
          : Array.isArray(answer) && (question.type !== "order" || ready(question, answer as string[]));
    if (fits) kept[question.id] = answer as Answer;
  }
  return kept;
}

// ----------------------------------------------------------------- recordings

/** The index of the words being spoken at `time`, or -1 between two sentences. */
export function segmentAt(segments: readonly Segment[], time: number): number {
  let low = 0,
    high = segments.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (time < segments[mid].start) high = mid - 1;
    else if (time >= segments[mid].end) low = mid + 1;
    else return mid;
  }
  return -1;
}

/** The sentences of a recording that contain every word of the search. */
export function found(segments: readonly Segment[], query: string): number[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return segments.flatMap((segment, i) => (words.every((word) => fold(segment.text).includes(word)) ? [i] : []));
}

/** `?t=83` in an address: the second to start from. Anything else starts at the beginning. */
export function startTime(value: string | string[] | undefined): number {
  const seconds = Number(Array.isArray(value) ? value[0] : value);
  return Number.isFinite(seconds) && seconds > 0 && seconds <= 36_000 ? Math.floor(seconds) : 0;
}

/** The address of YouTube's own player, on its cookie-less domain. Null for an id it would not accept. */
export function youtubeEmbed(id: string | null | undefined, start = 0): string | null {
  if (!id || !/^[\w-]{6,20}$/.test(id)) return null;
  return `https://www.youtube-nocookie.com/embed/${id}?rel=0${start > 0 ? `&start=${Math.floor(start)}` : ""}`;
}

// --------------------------------------------------------------------- mentor

export type MentorMode = "explain" | "example" | "guide" | "quiz" | "mistake" | "source";

export interface MentorMessage {
  id: string;
  role: "user" | "assistant";
  mode: MentorMode;
  content: string;
  citations: Citation[];
  /** grounded: said by the sources · related: the closest passage · not_found · refused · info */
  grounding: "grounded" | "related" | "not_found" | "refused" | "info" | "";
  /** "quotes" when the answer is the sources' own sentences; otherwise the model that worded it */
  engine: string;
  payload: {
    check?: { prompt: string; options: Option[]; answer: string; explain: string };
    workshop?: { slug: string; challenge: string; body: string };
    question?: Question | string;
    near?: Citation[];
    href?: string | null;
    findings?: { text: string; fix?: string }[];
  };
  helpful: boolean | null;
  created_at: string;
}

export interface MentorReply {
  conversation_id: string;
  message: MentorMessage;
}

/** One question with what answered it. */
export interface Exchange {
  id: string;
  asked: MentorMessage | null;
  answers: MentorMessage[];
}

/** A conversation as the panel shows it: each question with its answer, the latest first, so a new answer appears right under the place it was asked from. */
export function exchanges(turns: MentorMessage[]): Exchange[] {
  const out: Exchange[] = [];
  for (const turn of turns) {
    if (turn.role === "user") out.push({ id: turn.id, asked: turn, answers: [] });
    else if (out.length) out[out.length - 1].answers.push(turn);
    else out.push({ id: turn.id, asked: null, answers: [turn] });
  }
  return out.reverse();
}

/**
 * An answer cut where it points at its sources: "Set them face down [2]." becomes
 * ["Set them face down ", 2, "."]. Only numbers the answer really has sources for become marks.
 */
export function cited(content: string, sources: number): (string | number)[] {
  const parts: (string | number)[] = [];
  let rest = 0;
  for (const mark of content.matchAll(/\[(\d{1,2})\]/g)) {
    const n = Number(mark[1]);
    if (n < 1 || n > sources) continue;
    if (mark.index > rest) parts.push(content.slice(rest, mark.index));
    parts.push(n);
    rest = mark.index + mark[0].length;
  }
  if (rest < content.length) parts.push(content.slice(rest));
  return parts;
}

// ---------------------------------------------------------------------- notes

export interface Note {
  id: string;
  lesson_id: string;
  content: string;
  at_seconds: number | null;
  updated_at: string;
  lesson_title: string;
  href: string;
}

export const NOTE_MAX = 4000;
export const QUESTION_MAX = 600;

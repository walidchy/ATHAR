/**
 * A learner's own space: what the dashboard, the paths and the profile read from the API,
 * and the small sums they make of it. Kept free of React so every rule can be tested.
 */
import type { Given } from "@/lib/kept";
import { lessonHref, resume, type CourseItem } from "@/lib/learn";
import type { PathItem, WorkshopCard } from "@/lib/types";

// ----------------------------------------------------------------------- wall

/** One place on a learner's wall: a lesson to finish or an exercise to pass. */
export interface WallPiece {
  kind: "lesson" | "challenge";
  craft_slug: string | null;
  title: string;
  /** the course or the bench it belongs to */
  within: string;
  /** the language `title` is written in */
  language: string;
  /** the language `within` is written in: a bench cut from a recording keeps the recording's, its exercises are named in the reader's */
  within_language: string;
  href: string;
  done: boolean;
  at: string | null;
  score: number | null;
}

export interface CraftRun {
  craft: string | null;
  pieces: WallPiece[];
  done: number;
}

/**
 * The wall in the order it is laid: craft after craft, as the API first names them, and inside a craft
 * the order the API gave. A piece keeps its place from one visit to the next.
 */
export function runs(pieces: readonly WallPiece[]): CraftRun[] {
  const out = new Map<string | null, CraftRun>();
  for (const piece of pieces) {
    const run = out.get(piece.craft_slug) ?? { craft: piece.craft_slug, pieces: [], done: 0 };
    run.pieces.push(piece);
    if (piece.done) run.done++;
    out.set(piece.craft_slug, run);
  }
  return [...out.values()];
}

export const laidOrder = (pieces: readonly WallPiece[]): WallPiece[] => runs(pieces).flatMap((run) => run.pieces);

/** The stars laid after a moment, the last dozen of them: those that catch the light when the wall is opened. */
export function laidSince(pieces: readonly WallPiece[], before: string): ReadonlySet<number> {
  return new Set(
    pieces
      .flatMap(({ done, at }, seat) => (done && at && at > before ? [{ seat, at }] : []))
      .sort((a, b) => a.at.localeCompare(b.at))
      .slice(-12)
      .map(({ seat }) => seat),
  );
}

export interface WallCount {
  total: number;
  done: number;
  lessons: [number, number];
  exercises: [number, number];
}

export function countWall(pieces: readonly WallPiece[]): WallCount {
  const of = (kind: WallPiece["kind"]): [number, number] => {
    const mine = pieces.filter((p) => p.kind === kind);
    return [mine.filter((p) => p.done).length, mine.length];
  };
  return {
    total: pieces.length,
    done: pieces.filter((p) => p.done).length,
    lessons: of("lesson"),
    exercises: of("challenge"),
  };
}

/** The pieces proved last, newest first. */
export function lately(pieces: readonly WallPiece[], most = 3): WallPiece[] {
  return pieces
    .filter((p) => p.done && p.at)
    .sort((a, b) => (a.at! < b.at! ? 1 : a.at! > b.at! ? -1 : 0))
    .slice(0, most);
}

// --------------------------------------------------------------------- advice

export interface Advice {
  reason: "weak_skill" | "continue" | "unfinished_challenge" | "new_course";
  title: string;
  href: string;
  skill?: string;
  course?: string;
  score?: number;
  language?: string;
  craft_id?: string;
  /** what its drawing is made from: the figure of a lesson, or the kind of bench of an exercise */
  figure?: string | null;
  has_video?: boolean;
  kind?: WorkshopCard["kind"];
}

export const ADVICE = ["weak_skill", "continue", "unfinished_challenge", "new_course"] as const;

/** An unknown reason is still shown, as plain advice: the page never drops what the server recommends. */
export const adviceKind = (reason: string): Advice["reason"] | "other" =>
  (ADVICE as readonly string[]).includes(reason) ? (reason as Advice["reason"]) : "other";

// -------------------------------------------------------------------- courses

export interface BoardCourse extends CourseItem {
  percent: number;
  /** the lesson the learner was last in */
  resume: string | null;
  last_accessed_at: string | null;
  completed: boolean;
}

/** Where the button of a started course leads: the first lesson not finished, or the course page once all are. */
export function courseDoor(course: BoardCourse): { href: string; state: "start" | "continue" | "again" } {
  const target = resume(course.outline, course.progress);
  if (!target) return { href: `/courses/${course.slug}`, state: "start" };
  if (target.state === "again") return { href: `/courses/${course.slug}`, state: "again" };
  return { href: lessonHref(course.slug, target.slug), state: target.state === "continue" ? "continue" : "start" };
}

// --------------------------------------------------------------------- skills

export interface SkillRow {
  id: string;
  slug: string;
  name: string;
  /** the language `name` is written in: a skill drafted from a recording keeps the recording's */
  language: string;
  difficulty: string;
  craft_slug: string;
  craft_name: string;
  /** how many exercises can prove this skill, how many the learner passed, how many they tried */
  exercises: number;
  proven: number;
  tried: number;
  mastery: number;
  state: "solid" | "growing" | "untouched";
  /** the mistakes people usually make with this skill, and what to do instead: editorial, not the learner's own */
  mistakes: { text: string; remedy: string }[];
}

export interface SkillGroup {
  craft: string;
  name: string;
  skills: SkillRow[];
  solid: number;
  growing: number;
}

export function skillGroups(skills: readonly SkillRow[]): SkillGroup[] {
  const out = new Map<string, SkillGroup>();
  for (const skill of skills) {
    const group = out.get(skill.craft_slug) ?? {
      craft: skill.craft_slug,
      name: skill.craft_name,
      skills: [],
      solid: 0,
      growing: 0,
    };
    group.skills.push(skill);
    if (skill.state === "solid") group.solid++;
    else if (skill.state === "growing") group.growing++;
    out.set(skill.craft_slug, group);
  }
  // the crafts a learner has touched come first; inside one, the order of the craft is kept
  return [...out.values()].sort((a, b) => Number(b.solid + b.growing > 0) - Number(a.solid + a.growing > 0));
}

// ---------------------------------------------------------------------- board

export interface Earned {
  code: string;
  earned_at: string | null;
}

/** The exercise a milestone is named after, as a bench and an exercise of it. */
const MARK_EXERCISE: Record<string, readonly [string, string]> = {
  first_star: ["zellige", "almond-ring"],
  first_cloth: ["loom", "plain-weave"],
  first_joint: ["woodworking", "stool"],
};
const MARK_RULE = ["ten_plates", "course_finished", "curious", "keeper"] as const;

export type MarkHow =
  | { how: "exercise"; bench: string; exercise: string }
  | { how: "every_challenge"; bench: string }
  | { how: (typeof MARK_RULE)[number] }
  | { how: "generic" };

/**
 * What reaching a milestone takes, said with the names the learner sees elsewhere. The names come from their wall,
 * so a bench that is closed today is not promised by name. A milestone this page has never heard of says nothing.
 */
export function markHow(code: string, wall: readonly WallPiece[]): MarkHow | null {
  // only a code written above: "constructor" is a key of every object, and no milestone
  const named = Object.prototype.hasOwnProperty.call(MARK_EXERCISE, code) ? MARK_EXERCISE[code] : undefined;
  if (named) {
    const piece = wall.find((p) => p.kind === "challenge" && p.href === `/workshops/${named[0]}?challenge=${named[1]}`);
    return piece ? { how: "exercise", bench: piece.within, exercise: piece.title } : { how: "generic" };
  }
  if (code === "every_challenge") {
    const piece = wall.find((p) => p.kind === "challenge" && p.href.startsWith("/workshops/zellige?"));
    return piece ? { how: "every_challenge", bench: piece.within } : null;
  }
  return (MARK_RULE as readonly string[]).includes(code) ? { how: code as (typeof MARK_RULE)[number] } : null;
}

export interface Board {
  courses: BoardCourse[];
  skills: SkillRow[];
  wall: WallPiece[];
  recommendations: Advice[];
  achievements: Earned[];
  projects: number;
  notes: number;
}

// ---------------------------------------------------------------------- paths

export interface LearningPath {
  slug: string;
  title: string;
  description: string;
  difficulty: string;
  craft_slug: string;
  craft_family: string;
  items: PathItem[];
}

export interface PathStanding {
  done: number;
  total: number;
  minutes: number;
  /** minutes of the steps still to take */
  left: number;
  /** the first step not taken yet; null when the path is walked */
  next: PathItem | null;
  /** its place in the path, counted from one */
  position: number;
  state: "new" | "going" | "walked";
}

export function standing(items: readonly PathItem[]): PathStanding {
  const done = items.filter((item) => item.done).length;
  const index = items.findIndex((item) => !item.done);
  return {
    done,
    total: items.length,
    minutes: items.reduce((sum, item) => sum + (item.minutes || 0), 0),
    left: items.reduce((sum, item) => sum + (item.done ? 0 : item.minutes || 0), 0),
    next: index === -1 ? null : items[index],
    position: index === -1 ? items.length : index + 1,
    state: items.length > 0 && done === items.length ? "walked" : done > 0 ? "going" : "new",
  };
}

// -------------------------------------------------------------------- account

export interface Profile {
  full_name: string;
  email: string;
  language: "en" | "fr" | "ar";
  bio: string;
  region: string;
  interests: string[];
  portfolio_public: boolean;
  portfolio_slug: string | null;
  consent_ai_processing: boolean;
  consent_training_data: boolean;
  /** a language model is connected to this install: without one the mentor only quotes, whatever the learner chose */
  mentor_uses_model: boolean;
  email_verified: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface SessionRow {
  id: string;
  user_agent: string;
  created_at: string;
  current: boolean;
}

export const BIO_MAX = 600;
export const INTERESTS_MAX = 12;
export const INTEREST_MAX = 120;

/** What a person typed as interests, one per comma or line: trimmed, without repeats, never more than the server takes. */
export function interestsFrom(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/[,\n،؛;]/)) {
    const value = raw.trim().replace(/\s+/g, " ").slice(0, INTEREST_MAX);
    const key = value.toLocaleLowerCase();
    if (!value || seen.has(key)) continue;
    seen.add(key);
    out.push(value);
    if (out.length === INTERESTS_MAX) break;
  }
  return out;
}

/** A browser as people name it, from what it sent when the session was opened. Unknown ones are shown as sent. */
export function device(agent: string): { browser: string; system: string } {
  const text = agent || "";
  const browser = /Edg\//.test(text)
    ? "Edge"
    : /OPR\/|Opera/.test(text)
      ? "Opera"
      : /Firefox\//.test(text)
        ? "Firefox"
        : /Chrome\//.test(text)
          ? "Chrome"
          : /Safari\//.test(text)
            ? "Safari"
            : "";
  const system = /Windows/.test(text)
    ? "Windows"
    : /Android/.test(text)
      ? "Android"
      : /iPhone|iPad|iOS/.test(text)
        ? "iOS"
        : /Mac OS X|Macintosh/.test(text)
          ? "macOS"
          : /Linux/.test(text)
            ? "Linux"
            : "";
  return { browser, system };
}

// ---------------------------------------------------------------- kept pieces

/** A piece of work a learner chose to keep from a bench. */
export interface KeptPiece {
  id: string;
  title: string;
  workshop: string;
  challenge_id: string;
  /** the names of the bench and of the exercise it was made on, in the reader's language when they exist in it */
  bench: string;
  exercise: string;
  kind: "zellige" | "loom" | "woodworking" | "process" | null;
  craft_slug: string | null;
  score: number;
  passed: boolean;
  is_public: boolean;
  updated_at: string;
  /** the work itself: what the bench held when the piece was kept. Untrusted: it is whatever the browser sent. */
  state?: Record<string, unknown>;
  /** what the bench had set up before the first piece was laid: the star of a panel, the warp of a cloth */
  given?: Given;
}

export interface SavedItem {
  id: string;
  item_type: "craft" | "course" | "lesson" | "workshop";
  item_id: string;
  title: string;
  href: string;
}

/** A conversation with the mentor, as the list of earlier ones gives it. */
export interface Talk {
  id: string;
  /** the question it began with; empty when it began by asking the mentor for a question or for the last mistake */
  title: string;
  began: "question" | "quiz" | "mistake";
  updated_at: string;
  /** the lesson it was begun beside, when that lesson can still be read */
  lesson: { title: string; href: string } | null;
}

export interface NoteRow {
  id: string;
  lesson_id: string;
  content: string;
  at_seconds: number | null;
  updated_at: string;
  lesson_title: string;
  href: string;
}

/** Shapes of what the API returns. Kept by hand, next to the pages that read them. */
import type { Asked } from "@/lib/gesture";
import type { Picture } from "@/lib/plates";

export type Level = "named" | "sourced" | "recorded" | "taught";
/** From a craft the wall only names to one it teaches. */
export const LEVELS: readonly Level[] = ["named", "sourced", "recorded", "taught"];
export type PatternId =
  | "rings"
  | "grain"
  | "weave"
  | "stitch"
  | "hammer"
  | "courses"
  | "plait"
  | "arc"
  | "pages"
  | "strings"
  | "khatam"
  | "spiral";

export interface Environment {
  key: string;
  label: string;
  bench: string;
  accent: string;
  accent2: string;
  surface: string;
  deep: string;
  ink: string;
  pattern: PatternId;
}

export interface CraftCard {
  id: string;
  slug: string;
  name: string;
  native_name: string;
  summary: string;
  family: string;
  risk: string;
  level: Level;
  place: string;
  latitude: number | null;
  longitude: number | null;
  programme_year: number | null;
  is_flagship: boolean;
  origin: string;
  /** How many films of it, published elsewhere, are shown beside it. */
  film_count: number;
  environment: Environment;
}

/** A film someone published on YouTube. The title and the length are YouTube's, and may be missing for a while. */
export interface Film {
  id: string;
  video_id: string;
  /** What it shows, in our own words: in the reader's language, or in `about_language` when nobody has written them there. */
  about: string;
  about_language: string | null;
  title: string;
  by: string;
  /** The language of the voice, and of the subtitles its publisher added. Empty when nobody has checked. */
  spoken: string;
  subtitles: string;
  seconds: number;
  url: string;
}

export interface FilmedCraft extends CraftCard {
  films: Film[];
}

export interface PublicSource {
  title: string;
  publisher: string;
  url: string;
  date: string;
}

export interface Programme {
  name: string;
  operator: string;
  as_of: string;
  crafts_covered: number;
  crafts_preserved: number;
  masters: number;
  apprentices: number;
  apprentices_completed: number;
  training_months: number;
  extended_to: number;
  sources: PublicSource[];
  note: string;
}

export interface Atlas {
  crafts: CraftCard[];
  counts: {
    total: number;
    /** crafts with at least one film */
    on_film: number;
    by_level: Record<Level, number>;
    by_family: Record<string, number>;
    by_risk: Record<string, number>;
  };
  programme: Programme | null;
}

export interface WorkshopCard {
  id: string;
  slug: string;
  kind: "zellige" | "loom" | "woodworking" | "process";
  title: string;
  /** the language the words of this bench came in: one cut from a recording keeps the recording's */
  language: string;
  description: string;
  limitation: string;
  craft_id: string;
  /** the recording this bench was cut from, when there is one */
  source_id: string | null;
}

/** An exercise in the list of its bench, with where the learner stands on it. */
export interface OpenExercise {
  id: string;
  title: string;
  level: string;
  minutes: number;
  /** what is asked of the hand itself, for an exercise done with nothing else */
  gesture: Asked | null;
  /** whose gesture it follows, when a practitioner gave it */
  given: { maker: string; sample: boolean; language: string } | null;
  passed: boolean;
  /** null until it has been tried */
  best_score: number | null;
  attempts: number;
}

/** A bench in the list of all of them, with its exercises in the order they get harder. */
export interface OpenWorkshop extends WorkshopCard {
  challenges: OpenExercise[];
  /** its pattern book: how many models it holds, how many the learner has made, and a few of its plates */
  book: { models: number; made: number; samples: { id: string; title: string; picture: Picture }[] };
}

/** A model of a pattern book, with the finished piece as its plate shows it. */
export interface BookModel extends OpenExercise {
  pieces: number;
  picture: Picture;
}

export interface PatternBook extends WorkshopCard {
  craft: CraftCard | null;
  /** the plate at the door of the book */
  cover: string;
  families: { id: string; title: string; note: string; models: BookModel[] }[];
}

export interface SourceCard {
  id: string;
  kind: string;
  title: string;
  creator: string;
  url: string;
  license: string;
  language: string;
  rights_status: string;
  duration_seconds: number;
  external_id: string;
  is_fixture: boolean;
  attribution: string;
}

export interface PathItem {
  type: "lesson" | "challenge";
  title: string;
  minutes: number;
  href: string;
  done: boolean;
  level?: string;
  workshop?: string;
  challenge?: string;
}

export interface WorldChallenge extends OpenExercise {
  /** the lesson that teaches it */
  lesson: { title: string; href: string } | null;
}

export interface WorldProject {
  slug: string;
  difficulty: string;
  minutes: number;
  title: string;
  brief: string;
  objectives: string[];
  materials: string[];
  result: string;
  workshop: string;
  challenge: string;
  steps: number;
  href: string;
  prerequisites: PathItem[];
  kept: number;
  passed: boolean;
}

export interface WorldSkill {
  id: string;
  slug: string;
  name: string;
  /** the language `name` is written in: a skill drafted from a recording keeps the recording's */
  language: string;
  difficulty: string;
  mastery?: number;
  state?: "solid" | "growing" | "untouched";
  exercises?: number;
  proven?: number;
  tried?: number;
}

export interface WorldCourse {
  id: string;
  slug: string;
  title: string;
  description: string;
  difficulty: string;
  minutes: number;
  lesson_count: number;
  languages: string[];
  /** the language the words of this course came in */
  served_language: string;
  /** the recording it was drafted from, when there is one */
  source_id: string | null;
  outline: {
    id: string;
    slug: string;
    title: string;
    minutes: number;
    has_video: boolean;
    figure: string | null;
    done: boolean;
  }[];
  done: number;
  resume: string | null;
  figures: number;
}

export type CycleStep =
  "discover" | "understand" | "watch" | "explore" | "ask" | "practise" | "feedback" | "challenge" | "project" | "track";

export interface World extends CraftCard {
  facts: { text: string; source: number | null }[];
  open_questions: string[];
  sources: PublicSource[];
  tools: { id: string; name: string }[];
  materials: { id: string; name: string }[];
  safety_notice: string;
  courses: WorldCourse[];
  workshops: (Omit<OpenWorkshop, "challenges"> & { challenges: WorldChallenge[] })[];
  /** Films and voices held here, with their makers' consent. */
  recordings: (SourceCard & { poster: string | null })[];
  films: Film[];
  /** Pages published elsewhere, that an administrator registered beside the craft. */
  links: SourceCard[];
  skills: WorldSkill[];
  siblings: CraftCard[];
  paths: {
    slug: string;
    title: string;
    description: string;
    difficulty: string;
    items: PathItem[];
    done: number;
    minutes: number;
  }[];
  projects: WorldProject[];
  cycle: { step: CycleStep; count: number; open: boolean; href: string | null }[];
  open_steps: number;
  mentor: { passages: number; open: boolean };
  next: {
    reason: string;
    title: string;
    type: string;
    href: string | null;
    path?: string;
    position?: number;
    of?: number;
  } | null;
  signed_in: boolean;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  language: "en" | "fr" | "ar";
  roles: string[];
  email_verified: boolean;
  is_demo: boolean;
}

export interface Citation {
  n: number;
  kind: "lesson" | "transcript" | "craft";
  title: string;
  quote: string;
  relevance: number;
  href?: string | null;
  context?: string;
  start_seconds?: number | null;
}

export interface SearchResult {
  query: string;
  grounded: boolean;
  related: boolean;
  hits: Citation[];
}

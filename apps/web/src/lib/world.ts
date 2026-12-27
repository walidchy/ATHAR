/**
 * How the lessons, the exercises and the projects of a craft lead to each other. Built only from the links they
 * declare, and kept free of React so that it can be tested.
 */
import { lessonHref } from "@/lib/learn";
import type { World } from "@/lib/types";

export interface MapNode {
  id: string;
  title: string;
  href: string;
  done: boolean;
  /** tried, not passed yet */
  begun?: boolean;
}

export interface MapEdge {
  from: string;
  to: string;
  /** from a lesson straight to a project, over the exercises between them */
  far?: boolean;
}

export interface CraftMap {
  lessons: MapNode[];
  exercises: MapNode[];
  projects: MapNode[];
  edges: MapEdge[];
}

/** What ATHAR wrote itself. A lesson or a bench drafted from a recording is shown beside that recording. */
export const own = <T extends { source_id: string | null }>(world: Pick<World, "recordings">, items: T[]): T[] =>
  items.filter((item) => !world.recordings.some((recording) => recording.id === item.source_id));

const exerciseId = (bench: string, exercise: string) => `${bench}:${exercise}`;

/** Only of what ATHAR wrote: what a recording leads to is one line, shown under it. */
export function mapOf(world: Pick<World, "courses" | "workshops" | "projects" | "recordings">): CraftMap {
  const { projects } = world;
  const lessons: MapNode[] = own(world, world.courses).flatMap((course) =>
    course.outline.map((lesson) => {
      const href = lessonHref(course.slug, lesson.slug);
      return { id: href, href, title: lesson.title, done: lesson.done };
    }),
  );
  const place = new Map(lessons.map((lesson, i) => [lesson.id, i]));
  const exercises = own(world, world.workshops)
    .flatMap((bench) =>
      bench.challenges.map((exercise) => ({
        node: {
          id: exerciseId(bench.slug, exercise.id),
          title: exercise.title,
          href: `/workshops/${bench.slug}?challenge=${encodeURIComponent(exercise.id)}`,
          done: exercise.passed,
          begun: exercise.attempts > 0,
        },
        lesson: exercise.lesson?.href,
      })),
    )
    // in the order of the lessons that teach them, so that the lines do not cross; an open bench comes last
    .sort((a, b) => (place.get(a.lesson ?? "") ?? Infinity) - (place.get(b.lesson ?? "") ?? Infinity) || 0);
  const known = new Set([...lessons.map((node) => node.id), ...exercises.map(({ node }) => node.id)]);
  const edges: MapEdge[] = [
    ...exercises.flatMap(({ node, lesson }) => (lesson ? [{ from: lesson, to: node.id }] : [])),
    ...projects.flatMap((project) =>
      project.prerequisites.map((need) => ({
        from: need.type === "lesson" ? need.href : exerciseId(need.workshop ?? "", need.challenge ?? ""),
        to: project.slug,
        far: need.type === "lesson",
      })),
    ),
  ].filter((edge) => known.has(edge.from));
  return {
    lessons,
    exercises: exercises.map(({ node }) => node),
    projects: projects.map((project) => ({
      id: project.slug,
      title: project.title,
      href: project.href,
      done: project.passed,
      begun: project.kept > 0,
    })),
    edges,
  };
}

import { StarMark } from "@/components/space/StarMark";

/**
 * A course seen from afar: one star for each of its lessons, in their order, glazed once the lesson is finished.
 * It is a picture: the words beside it give the count.
 */
export function CourseStars({ lessons, done }: { lessons: readonly { id: string }[]; done: ReadonlySet<string> }) {
  return (
    <span className="flex flex-wrap items-center" aria-hidden="true">
      {lessons.map((lesson, i) => (
        <span key={lesson.id} className="flex items-center">
          {i > 0 && <span className="mx-0.5 h-[1.5px] w-2 bg-current opacity-30" />}
          <StarMark state={done.has(lesson.id) ? "laid" : "pencil"} size={24} />
        </span>
      ))}
    </span>
  );
}

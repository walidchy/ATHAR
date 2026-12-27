import { exerciseStep } from "@/components/BenchPanel";
import { LessonDrawing } from "@/components/learn/LessonDrawing";
import { Said, TongueScope } from "@/components/learn/tongue";
import { Sign } from "@/components/Sign";
import { StarLine, type Step } from "@/components/StarLine";
import { Section } from "@/components/world/parts";
import { capital, clock } from "@/lib/format";
import { lessonHref } from "@/lib/learn";
import { getI18n } from "@/lib/server";
import type { World } from "@/lib/types";

/**
 * Films and voices made for ATHAR, held here with their makers' consent. Each stands with what was made of it, in the
 * order it is followed: the lesson, then the bench where its gestures are put back in order.
 */
export async function Recorded({ world }: { world: World }) {
  const { t, messages } = await getI18n();
  if (world.recordings.length === 0) return null;
  const tongues: Record<string, string> = messages.tongue;
  return (
    <Section id="recordings" title={t("world.recordings")} body={t("world.recordingsBody")}>
      <ul className="mt-7 border-b border-line">
        {world.recordings.map((recording) => {
          const steps: Step[] = [
            ...world.courses
              .filter((course) => course.source_id === recording.id)
              .flatMap((course) =>
                course.outline.map((lesson) => ({
                  href: lessonHref(course.slug, lesson.slug),
                  title: course.outline.length > 1 ? lesson.title : t("world.recordedLesson"),
                  notes: [t("unit.min", { n: lesson.minutes })],
                  done: lesson.done,
                })),
              ),
            ...world.workshops
              .filter((shop) => shop.source_id === recording.id)
              .flatMap((shop) => shop.challenges.map((exercise) => exerciseStep(shop.slug, exercise, t))),
          ];
          return (
            <li
              key={recording.id}
              className="grid gap-x-12 gap-y-6 border-t border-line py-9 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] md:items-center"
            >
              {recording.poster ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={recording.poster}
                  alt=""
                  loading="lazy"
                  className="aspect-video w-full bg-char object-cover"
                />
              ) : (
                <LessonDrawing
                  lesson={{ figure: null, has_video: true }}
                  env={world.environment}
                  className="aspect-video w-full"
                />
              )}
              <div className="min-w-0">
                <TongueScope language={recording.language}>
                  <h3 className="text-2xl">
                    <Said>{recording.title}</Said>
                  </h3>
                </TongueScope>
                <p className="mt-1.5 flex flex-wrap gap-x-4 text-sm text-muted">
                  {recording.creator && <bdi>{recording.creator}</bdi>}
                  {recording.duration_seconds > 0 && (
                    <span className="tabular-nums">{clock(recording.duration_seconds)}</span>
                  )}
                  <span>{capital(tongues[recording.language] ?? recording.language)}</span>
                  {recording.license && <bdi>{recording.license}</bdi>}
                </p>
                {recording.is_fixture && (
                  <p className="mt-3 flex gap-2 text-sm">
                    <span className="mt-[0.2rem] shrink-0 text-warn">
                      <Sign tone="warn" size={15} />
                    </span>
                    {t("world.fixture")}
                  </p>
                )}
                {steps.length > 0 && <StarLine steps={steps} doneLabel={t("world.done")} className="mt-4" />}
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

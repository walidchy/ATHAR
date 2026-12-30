import Link from "next/link";
import { BenchDrawing } from "@/components/BenchDrawing";
import { HandPlate } from "@/components/HandPlate";
import { Said, TongueScope } from "@/components/learn/tongue";
import { Plate } from "@/components/Plate";
import { StarMark } from "@/components/space/StarMark";
import { StarLine, type Step } from "@/components/StarLine";
import { EnvPanel, EnvScope } from "@/components/ui";
import { apart, cx } from "@/lib/format";
import { getI18n } from "@/lib/server";
import type { Environment, OpenExercise, OpenWorkshop } from "@/lib/types";

/** An exercise as a step of a line of stars: begun once it is tried, laid once it is passed. */
export function exerciseStep(bench: string, exercise: OpenExercise, t: Awaited<ReturnType<typeof getI18n>>["t"]): Step {
  const { id, title, level, minutes, passed, attempts, best_score: best } = exercise;
  return {
    href: `/workshops/${bench}?challenge=${encodeURIComponent(id)}`,
    title,
    language: exercise.given?.language,
    notes: [
      t(`difficulty.${level}` as "difficulty.beginner"),
      ...(minutes > 0 ? [t("unit.min", { n: minutes })] : []),
      ...(best != null && best < 100 ? [t("world.best", { n: best })] : []),
      // whose gesture it follows; one given from a demonstration account is called a sample
      ...(exercise.given
        ? [
            exercise.given.sample
              ? t("studio.given.sampleMark")
              : exercise.given.maker
                ? t("studio.given.by", { name: apart(exercise.given.maker) })
                : t("studio.given.mark"),
          ]
        : []),
    ],
    done: passed,
    begun: attempts > 0,
  };
}

/**
 * A bench on its craft's dark panel: what is practised at it, what it cannot teach, and its exercises along a line
 * of stars. `small` is for a bench among several others.
 */
export async function BenchPanel({
  shop,
  env,
  craft,
  small = false,
}: {
  shop: OpenWorkshop;
  env: Environment;
  /** the craft it belongs to, named where benches of several crafts are listed */
  craft?: { slug: string; name: string };
  small?: boolean;
}) {
  const { t } = await getI18n();
  const [Title, Subtitle] = small ? (["h3", "h4"] as const) : (["h2", "h3"] as const);
  const byHand = shop.challenges.filter((exercise) => exercise.gesture);
  return (
    <EnvScope env={env} as="article" className="cut cut-lg">
      <EnvPanel env={env} strength={0.3} className={cx("flex h-full flex-col p-6 sm:p-8", !small && "lg:p-12")}>
        <TongueScope language={shop.language}>
          <div
            className={cx(
              "grid flex-1 gap-x-12 gap-y-8 sm:items-center",
              small
                ? "sm:grid-cols-[minmax(0,1fr)_minmax(0,9rem)] sm:items-start"
                : "sm:grid-cols-[minmax(0,1fr)_minmax(0,17rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]",
            )}
          >
            <div>
              {craft && (
                <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
                  <Link href={`/crafts/${craft.slug}`} className="link link-quiet font-semibold">
                    {craft.name}
                  </Link>
                  {!small && <span className="text-ivory/80">{env.bench}</span>}
                </p>
              )}
              <Title className={cx(craft && "mt-3", small ? "text-2xl" : "title-part")}>
                <Said>{shop.title}</Said>
              </Title>
              <p className={cx("mt-3 max-w-[50ch] text-ivory/90", !small && "text-lg")}>
                <Said>{shop.description}</Said>
              </p>
              <Link href={`/workshops/${shop.slug}`} className="btn btn-gold mt-6">
                {t("studio.enter")}
              </Link>
              <p className="mt-6 max-w-[56ch] text-sm text-ivory/85">
                <span className="font-semibold text-ivory">{t("studio.cannot")}.</span> <Said>{shop.limitation}</Said>
              </p>
            </div>
            <BenchDrawing
              kind={shop.kind}
              env={env}
              className={cx("mx-auto h-auto w-full", small ? "hidden sm:block" : "max-w-64 sm:max-w-none")}
            />
          </div>
        </TongueScope>
        {/* the exercises are named by ATHAR, in the reader's language, even at a bench cut from a recording */}
        <Subtitle className="sr-only">{t("studio.exercises")}</Subtitle>
        <StarLine
          steps={shop.challenges
            .filter((exercise) => !exercise.gesture)
            .map((exercise) => exerciseStep(shop.slug, exercise, t))}
          doneLabel={t("world.passed")}
          className="mt-8 border-t border-ivory/20 pt-6"
        />
        {byHand.length > 0 && (
          <section className="mt-8 grid items-center gap-x-12 gap-y-6 border-t border-ivory/20 pt-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)]">
            <div>
              <Subtitle className="text-2xl">{t("studio.gesture.title")}</Subtitle>
              <p className="mt-2 max-w-[42ch] text-ivory/90">{t("studio.gesture.body")}</p>
            </div>
            <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
              {byHand.map((exercise) => {
                const step = exerciseStep(shop.slug, exercise, t);
                return (
                  <li key={exercise.id}>
                    <Link href={step.href} className="plate-door">
                      <HandPlate asked={exercise.gesture!} env={env} className="block h-40 w-auto max-w-full" />
                      <span className="mt-2 flex items-start gap-3">
                        <StarMark state={step.done ? "laid" : step.begun ? "begun" : "pencil"} size={28} />
                        <span className="min-w-0">
                          <span className="plate-name">
                            <Said language={step.language}>{step.title}</Said>
                          </span>
                          <span className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-ivory/80">
                            {step.done && <span className="font-semibold">{t("world.passed")}</span>}
                            {step.notes.map((note) => (
                              <span key={note}>{note}</span>
                            ))}
                          </span>
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {shop.book.models > 0 && (
          <section className="mt-8 grid items-center gap-x-12 gap-y-8 border-t border-ivory/20 pt-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)]">
            <div>
              <Subtitle className="text-2xl">{t("studio.book.title")}</Subtitle>
              <p className="mt-2 text-ivory/90">
                {shop.book.made
                  ? t("studio.book.made", { made: shop.book.made, n: shop.book.models })
                  : t("studio.book.holds", { n: shop.book.models })}
              </p>
              <Link href={`/workshops/${shop.slug}/models`} className="btn btn-ghost mt-5">
                {t("studio.book.open")}
              </Link>
            </div>
            <ul className="grid grid-cols-2 gap-6 sm:grid-cols-4">
              {shop.book.samples.map((plate) => (
                <li key={plate.id}>
                  <Link
                    href={`/workshops/${shop.slug}?challenge=${encodeURIComponent(plate.id)}`}
                    aria-label={plate.title}
                    className="plate-door"
                  >
                    <Plate picture={plate.picture} className="w-full" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </EnvPanel>
    </EnvScope>
  );
}

import Link from "next/link";
import { StarLine } from "@/components/StarLine";
import { EnvScope } from "@/components/ui";
import { getI18n } from "@/lib/server";
import { standing } from "@/lib/space";
import type { Environment, PathItem } from "@/lib/types";

/** One path: where it leads, where the learner stands on it, and its steps along a line of stars. */
export async function PathArticle({
  path,
  env,
  craft,
  heading: Heading = "h2",
}: {
  path: { title: string; description: string; difficulty: string; items: PathItem[] };
  env: Environment;
  /** the craft it belongs to, named where paths of several crafts are listed */
  craft?: { slug: string; name: string };
  heading?: "h2" | "h3";
}) {
  const { t } = await getI18n();
  const at = standing(path.items);
  const door = at.state === "going" && at.next ? at.next.href : path.items[0]?.href;
  return (
    <EnvScope env={env} as="article" className="border-t border-line py-9">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div className="min-w-0">
          <Heading className={Heading === "h2" ? "text-3xl" : "text-2xl"}>{path.title}</Heading>
          <p className="mt-2 text-muted">{path.description}</p>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm text-muted">
            {craft && (
              <Link href={`/crafts/${craft.slug}`} className="link link-quiet font-semibold text-envtext">
                {craft.name}
              </Link>
            )}
            <span>{t(`difficulty.${path.difficulty}` as "difficulty.beginner")}</span>
            {at.state !== "new" && (
              <span className="font-semibold text-fg">
                {at.state === "walked"
                  ? t("space.paths.walked")
                  : t("space.paths.standing", { done: at.done, total: at.total })}
              </span>
            )}
            {at.state !== "walked" && (
              <span>
                {at.state === "going"
                  ? t("space.paths.left", { n: at.left })
                  : t("space.paths.whole", { n: at.minutes })}
              </span>
            )}
          </p>
        </div>
        {door && (
          <Link href={door} className="btn btn-env">
            {at.state === "going"
              ? t("space.paths.continue", { position: at.position })
              : at.state === "walked"
                ? t("space.paths.again")
                : t("space.paths.start")}
          </Link>
        )}
      </div>
      <StarLine
        className="mt-7"
        steps={path.items.map((item) => ({
          href: item.href,
          title: item.title,
          notes: [
            item.type === "lesson" ? t("world.next.lesson") : t("world.next.challenge"),
            t("unit.min", { n: item.minutes }),
          ],
          done: item.done,
        }))}
        doneLabel={t("world.done")}
        here={at.state === "going" ? at.next?.href : null}
        hereLabel={t("space.paths.nextStep")}
      />
    </EnvScope>
  );
}

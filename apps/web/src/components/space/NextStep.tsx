import Link from "next/link";
import { BenchDrawing } from "@/components/BenchDrawing";
import { LessonDrawing } from "@/components/learn/LessonDrawing";
import { EnvPanel, EnvScope } from "@/components/ui";
import type { Key } from "@/i18n/messages";
import { apart, cx } from "@/lib/format";
import { HOUSE } from "@/lib/learn";
import { getI18n } from "@/lib/server";
import { adviceKind, type Advice } from "@/lib/space";
import type { CraftCard, Environment } from "@/lib/types";

type T = (key: Key, vars?: Record<string, string | number>) => string;

const why = (t: T, advice: Advice): string => {
  switch (adviceKind(advice.reason)) {
    case "weak_skill":
      return t("space.advice.weak_skill", { skill: apart(advice.skill) });
    case "continue":
      return t("space.advice.continue", { course: apart(advice.course) });
    case "unfinished_challenge":
      return t("space.advice.unfinished_challenge");
    case "new_course":
      return t("space.advice.new_course");
    default:
      return t("space.advice.other");
  }
};

const whyBody = (t: T, advice: Advice): string | null => {
  switch (adviceKind(advice.reason)) {
    case "weak_skill":
      return t("space.advice.weak_skillBody");
    case "continue":
      return t("space.advice.continueBody");
    case "unfinished_challenge":
      return t("space.advice.unfinished_challengeBody", { score: Math.round(advice.score ?? 0) });
    case "new_course":
      return t("space.advice.new_courseBody");
    default:
      return null;
  }
};

/** What the step opens on: the figure of a lesson, or what lies on the bench of an exercise. */
function Picture({
  advice,
  env,
  onPanel = false,
  className,
}: {
  advice: Advice;
  env: Environment;
  onPanel?: boolean;
  className?: string;
}) {
  if (advice.kind) return <BenchDrawing kind={advice.kind} env={env} className={className} />;
  const lesson = { figure: advice.figure ?? null, has_video: advice.has_video ?? false };
  return <LessonDrawing lesson={lesson} env={env} onPanel={onPanel} className={className} />;
}

/** The step to take now, on the dark panel of its craft, and the two that could follow it. */
export async function NextStep({ advice, crafts }: { advice: Advice[]; crafts: ReadonlyMap<string, CraftCard> }) {
  const { t, locale } = await getI18n();
  const [first, ...then] = advice;
  const envOf = (each: Advice) => crafts.get(each.craft_id ?? "")?.environment ?? HOUSE;
  const title = (each: Advice) => (
    <bdi lang={each.language && each.language !== locale ? each.language : undefined}>{each.title}</bdi>
  );
  if (!first)
    return (
      <div className="mt-4 border-t border-line pt-4">
        <p className="font-medium">{t("space.advice.none")}</p>
        <p className="mt-2 text-ui text-muted">{t("space.advice.noneBody")}</p>
        <Link href="/contribute" className="btn btn-ghost btn-sm mt-4">
          {t("nav.contribute")}
        </Link>
      </div>
    );
  const env = envOf(first);
  return (
    <>
      <EnvScope env={env} className="cut cut-lg mt-4">
        <EnvPanel env={env} strength={0.3} className="p-6">
          <Picture advice={first} env={env} onPanel className={cx("mx-auto h-36", first.kind ? "w-auto" : "w-36")} />
          <p className="mt-5 text-sm text-ivory/85">{why(t, first)}</p>
          <p className="display mt-1 text-2xl">{title(first)}</p>
          {whyBody(t, first) && <p className="mt-2 text-ui text-ivory/85">{whyBody(t, first)}</p>}
          <Link href={first.href} className="btn btn-gold mt-5">
            {t(`space.advice.go.${adviceKind(first.reason)}`)}
          </Link>
        </EnvPanel>
      </EnvScope>
      {then.length > 0 && (
        <div className="mt-7">
          <h3 className="text-lg">{t("space.advice.then")}</h3>
          <ol className="mt-2 divide-y divide-line border-y border-line">
            {then.map((each) => (
              <li key={each.href} className="opened flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm text-muted">{why(t, each)}</p>
                  <Link href={each.href} className="opens link-name font-semibold">
                    {title(each)}
                  </Link>
                </div>
                <span className="grid h-14 w-14 shrink-0 place-items-center" style={{ background: envOf(each).deep }}>
                  <Picture advice={each} env={envOf(each)} className="h-14 w-14" />
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </>
  );
}

import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Meter } from "@/components/ui";
import { signInHref } from "@/lib/door";
import { getI18n } from "@/lib/server";
import type { World } from "@/lib/types";

function Names({ title, items }: { title: string; items: { id: string; name: string }[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h2 className="eyebrow">{title}</h2>
      <ul className="mt-3 flex flex-wrap gap-1.5">
        {items.map((item) => (
          <li key={item.id} className="chip">
            {item.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

async function Skills({ world }: { world: World }) {
  const { t } = await getI18n();
  if (world.skills.length === 0) return null;
  return (
    <div id="skills" className="scroll-mt-24">
      <h2 className="eyebrow">{t("world.skills")}</h2>
      <p className="mt-2 text-sm text-muted">{t("world.skillsBody")}</p>
      <ul className="mt-4 space-y-3">
        {world.skills.map((skill) => (
          <li key={skill.id}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-semibold">{skill.name}</span>
              <span className="shrink-0 text-xs text-muted">
                {skill.state
                  ? t(`world.skillState.${skill.state}`)
                  : t(`difficulty.${skill.difficulty}` as "difficulty.beginner")}
              </span>
            </div>
            {skill.mastery != null && <Meter value={skill.mastery * 100} label={skill.name} className="mt-1.5" />}
            {skill.exercises != null && skill.exercises > 0 && (
              <p className="mt-1 text-xs text-muted">
                {t("world.proven", { proven: skill.proven ?? 0, exercises: skill.exercises })}
              </p>
            )}
          </li>
        ))}
      </ul>
      {!world.signed_in && (
        <p className="mt-4 text-sm">
          <Link href={signInHref(`/crafts/${world.slug}`)} className="link text-envtext">
            {t("world.signInTrack")}
          </Link>
        </p>
      )}
    </div>
  );
}

/** What is on the bench: the tools, the matter, the skills it trains and what to beware of. */
export async function Aside({ world }: { world: World }) {
  const { t } = await getI18n();
  return (
    <aside className="space-y-8 lg:sticky lg:top-20 lg:self-start">
      <Names title={t("world.tools")} items={world.tools} />
      <Names title={t("world.matter")} items={world.materials} />
      <Skills world={world} />
      {world.safety_notice && (
        <div className="border-s-4 border-warn bg-card p-4">
          <p className="flex items-center gap-2 font-semibold">
            <ShieldAlert size={17} aria-hidden="true" className="text-warn" />
            {t("world.safety")}
          </p>
          <p className="mt-1 text-sm text-muted">{world.safety_notice}</p>
        </div>
      )}
    </aside>
  );
}

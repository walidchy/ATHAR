import Link from "next/link";
import { Mic } from "lucide-react";
import { AskSources } from "@/components/AskSources";
import { EnvScope } from "@/components/ui";
import { Aside } from "@/components/world/Aside";
import { Door } from "@/components/world/Door";
import { Story } from "@/components/world/Known";
import { LearningSteps } from "@/components/world/LearningSteps";
import { Section } from "@/components/world/parts";
import { Recorded } from "@/components/world/Recorded";
import { Lessons, Paths, Projects, Studios } from "@/components/world/TaughtHere";
import { WorldMap } from "@/components/world/WorldMap";
import { WorldCard } from "@/components/WorldCard";
import { getI18n } from "@/lib/server";
import { LEVELS, type World } from "@/lib/types";
import { mapOf } from "@/lib/world";

/** A craft's own place: someone at work in it, what can be learned and tried here, and what is known. */
export async function WorldPage({ world }: { world: World }) {
  const { t } = await getI18n();
  const taught = world.level === "taught";
  const map = mapOf(world);
  // a neighbour with something to learn from comes before one that is only named
  const neighbours = [...world.siblings]
    .sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level) || b.film_count - a.film_count)
    .slice(0, 3);

  return (
    <EnvScope env={world.environment}>
      <Door world={world} />
      <LearningSteps world={world} />

      <div className="wrap grid gap-x-14 gap-y-10 py-12 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-12 [&>section:first-child]:border-t-0 [&>section:first-child]:pt-0">
          <Paths world={world} />
          <Lessons world={world} />
          <Studios world={world} />
          <Projects world={world} />
          <Recorded world={world} />
          <Story world={world} />
          {map.edges.length > 0 && (
            <div className="hidden md:block">
              <Section id="map" title={t("world.mapTitle")} body={t("world.mapBody")}>
                <WorldMap
                  map={map}
                  labels={{
                    lessons: t("world.lessons"),
                    exercises: t("world.studio"),
                    projects: t("world.projects"),
                    done: t("world.done"),
                  }}
                />
              </Section>
            </div>
          )}
          {world.mentor.open && (
            <Section id="mentor" title={t("world.mentor")} body={t("world.mentorBody", { n: world.mentor.passages })}>
              <AskSources compact craft={world.slug} placeholder={t("ask.scoped")} />
              <Link href={`/tutor?craft=${world.slug}`} className="link mt-2 text-sm text-envtext">
                {t("world.mentorFull")}
              </Link>
            </Section>
          )}
        </div>
        <Aside world={world} />
      </div>

      {neighbours.length > 0 && (
        <section className="wrap">
          <h2 className="border-t border-line pt-8 text-2xl">
            {t("world.siblings", { family: t(`family.${world.family}` as "family.clay") })}
          </h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {neighbours.map((craft) => (
              <WorldCard key={craft.slug} craft={craft} level={t(`level.${craft.level}`)} compact />
            ))}
          </div>
        </section>
      )}

      {/* a craft that is not taught has already asked for its recording at the door */}
      {taught && (
        <section className="wrap pt-12">
          <div
            className="cut cut-lg flex flex-col items-start gap-5 p-8 text-ivory md:flex-row md:items-center md:justify-between"
            style={{ background: world.environment.deep }}
          >
            <div className="max-w-xl">
              <h2 className="text-2xl">{t("world.help")}</h2>
              <p className="mt-2 text-ivory/80">{t("world.helpBody")}</p>
            </div>
            <Link href={`/contribute?craft=${world.slug}`} className="btn btn-gold">
              <Mic size={17} aria-hidden="true" />
              {t("world.closed.record")}
            </Link>
          </div>
        </section>
      )}
    </EnvScope>
  );
}

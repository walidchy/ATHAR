import Link from "next/link";
import { Mic } from "lucide-react";
import { AskSources } from "@/components/AskSources";
import { EnvScope } from "@/components/ui";
import { BesideHere } from "@/components/world/BesideHere";
import { Door } from "@/components/world/Door";
import { Known } from "@/components/world/Known";
import { LearningSteps } from "@/components/world/LearningSteps";
import { Section } from "@/components/world/parts";
import { Recorded } from "@/components/world/Recorded";
import { Lessons, Paths, Projects, Skills, Studios } from "@/components/world/TaughtHere";
import { WorldMap } from "@/components/world/WorldMap";
import { WorldCard } from "@/components/WorldCard";
import type { Place } from "@/lib/beside";
import { getI18n } from "@/lib/server";
import { LEVELS, type World } from "@/lib/types";
import { mapOf } from "@/lib/world";

/**
 * A craft's own place: someone at work in it, what is known, what can be learned and tried here. The parts follow the
 * ten steps named under the door, from seeing to doing.
 */
export async function WorldPage({ world, places }: { world: World; places: readonly Place[] }) {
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
      <Known world={world} />
      <Paths world={world} />
      <Lessons world={world} />
      <Studios world={world} />
      <Projects world={world} />
      <Skills world={world} />
      <Recorded world={world} />
      <BesideHere world={world} places={places} />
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
        <Section
          id="mentor"
          band
          title={t("world.mentor")}
          body={t("world.mentorBody", { n: world.mentor.passages })}
          action={
            <Link href={`/tutor?craft=${world.slug}`} className="link text-envtext">
              {t("world.mentorFull")}
            </Link>
          }
        >
          <AskSources craft={world.slug} compact placeholder={t("ask.scoped")} />
        </Section>
      )}

      {neighbours.length > 0 && (
        <Section id="neighbours" title={t("world.siblings", { family: t(`family.${world.family}` as "family.clay") })}>
          <div className="mt-6 grid gap-5 sm:grid-cols-[repeat(auto-fit,minmax(17rem,1fr))]">
            {neighbours.map((craft) => (
              <WorldCard key={craft.slug} craft={craft} level={t(`level.${craft.level}`)} compact />
            ))}
          </div>
        </Section>
      )}

      {/* a craft that is not taught has already asked for its recording at the door */}
      {taught && (
        <section className="wrap pt-14">
          <div
            className="cut cut-lg flex flex-col items-start gap-5 p-8 text-ivory md:flex-row md:items-center md:justify-between"
            style={{ background: world.environment.deep }}
          >
            <div className="max-w-xl">
              <h2 className="text-2xl">{t("world.help")}</h2>
              <p className="mt-2 text-ivory/80">{t("world.helpBody")}</p>
            </div>
            <div className="flex flex-col items-start gap-3">
              <Link href={`/contribute?craft=${world.slug}`} className="btn btn-gold">
                <Mic size={17} aria-hidden="true" />
                {t("world.closed.record")}
              </Link>
              <Link href={`/apprenticeships/open?craft=${world.slug}`} className="link text-ivory/85">
                {t("world.besideOpen")}
              </Link>
            </div>
          </div>
        </section>
      )}
    </EnvScope>
  );
}

import Link from "next/link";
import type { ReactNode } from "react";
import { Sign } from "@/components/Sign";
import { OutsideLink, Section } from "@/components/world/parts";
import { capital, listOf } from "@/lib/format";
import { webLink } from "@/lib/learn";
import { contactHref } from "@/lib/letter";
import { getI18n } from "@/lib/server";
import type { World } from "@/lib/types";

/** Something short to know about the craft, under its name: what it is worked with, what to beware of. */
function Note({ title, warn = false, children }: { title: string; warn?: boolean; children: ReactNode }) {
  return (
    <div>
      <h3 className="flex items-start gap-2 text-base">
        {warn && (
          <span className="shrink-0 text-warn">
            <Sign tone="warn" size={17} />
          </span>
        )}
        {title}
      </h3>
      <div className="mt-1.5 text-ui text-muted">{children}</div>
    </div>
  );
}

/** What is written about the craft, sentence by sentence with its source, and what is still asked. */
export async function Known({ world }: { world: World }) {
  const { t, locale } = await getI18n();
  const { facts, sources, links, tools, materials } = world;
  // the first question of a craft that is not taught is already asked at its door
  const questions = world.level === "taught" ? world.open_questions : world.open_questions.slice(1);
  const names = (items: { name: string }[]) =>
    capital(
      listOf(
        items.map((item) => item.name),
        locale,
      ),
    );
  return (
    <Section
      id="story"
      title={t("world.story")}
      body={
        <>
          {facts.length ? t("world.storyBody") : t("world.noFacts")}
          {/* nobody has confirmed them yet, so they are not passed off as sourced */}
          {tools.length + materials.length > 0 && ` ${t("world.usual")}`}
        </>
      }
    >
      {facts.length > 0 && (
        <ul className="mt-7 grid gap-x-10 gap-y-7 md:grid-cols-[repeat(auto-fit,minmax(17rem,1fr))]">
          {facts.map((fact) => (
            <li key={fact.text} className="border-t-2 border-env pt-3 text-lg leading-snug">
              <p className="max-w-[46ch]">
                {fact.text}
                {fact.source != null && sources[fact.source] && (
                  <sup className="ms-1 text-xs font-semibold">
                    <a href={`#source-${fact.source + 1}`} className="link-name text-envtext">
                      [{fact.source + 1}]
                    </a>
                  </sup>
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
      {questions.length > 0 && (
        <div className="mt-9">
          <h3 className="text-xl">{t("world.question")}</h3>
          <ul className="mt-2 space-y-1 text-lg">
            {questions.map((question) => (
              <li key={question}>{question}</li>
            ))}
          </ul>
          <Link href={contactHref(world.slug)} className="link mt-2 text-envtext">
            {t("world.answer")}
          </Link>
        </div>
      )}
      <div className="mt-9 grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
        {tools.length > 0 && <Note title={t("world.tools")}>{names(tools)}</Note>}
        {materials.length > 0 && <Note title={t("world.matter")}>{names(materials)}</Note>}
        {world.safety_notice && (
          <Note title={t("world.safety")} warn>
            {world.safety_notice}
          </Note>
        )}
        {sources.length > 0 && (
          <Note title={t("world.sources")}>
            <ol className="space-y-1">
              {sources.map((source, i) => (
                <li key={source.url} id={`source-${i + 1}`} className="flex scroll-mt-24 gap-2">
                  <span className="font-semibold tabular-nums">[{i + 1}]</span>
                  <span className="min-w-0">
                    <span className="text-fg">
                      <OutsideLink href={source.url}>{source.title}</OutsideLink>
                    </span>
                    <bdi className="block text-sm">
                      {source.publisher}
                      {source.date ? `, ${source.date}` : ""}
                    </bdi>
                  </span>
                </li>
              ))}
            </ol>
          </Note>
        )}
        {links.length > 0 && (
          <Note title={t("world.elsewhere")}>
            <ul className="space-y-1">
              {links.map((link) => {
                const href = webLink(link.url);
                const from = [link.creator, link.license].filter(Boolean).join(", ");
                return (
                  <li key={link.id}>
                    <span className="text-fg">
                      {href ? <OutsideLink href={href}>{link.title}</OutsideLink> : <bdi>{link.title}</bdi>}
                    </span>
                    {from && <bdi className="block text-sm">{from}</bdi>}
                  </li>
                );
              })}
            </ul>
          </Note>
        )}
      </div>
    </Section>
  );
}

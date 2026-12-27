import Link from "next/link";
import { FileText } from "lucide-react";
import { Star } from "@/components/Logo";
import { OutsideLink, Section } from "@/components/world/parts";
import { webLink } from "@/lib/learn";
import { getI18n } from "@/lib/server";
import type { World } from "@/lib/types";

/** What is written about the craft, sentence by sentence with its source, and what is still asked. */
export async function Story({ world }: { world: World }) {
  const { t } = await getI18n();
  const { facts, sources, links } = world;
  // the first question of a craft that is not taught is already asked at its door
  const questions = world.level === "taught" ? world.open_questions : world.open_questions.slice(1);
  return (
    <Section id="story" title={t("world.story")} body={facts.length ? t("world.storyBody") : t("world.noFacts")}>
      {facts.length > 0 && (
        <ul className="max-w-[62ch] space-y-3">
          {facts.map((fact) => (
            <li key={fact.text} className="flex gap-3 text-lg">
              <Star size={12} className="mt-2.5 shrink-0 text-env2" />
              <span>
                {fact.text}
                {fact.source != null && sources[fact.source] && (
                  <sup className="ms-1 text-xs font-semibold">
                    <a href={`#source-${fact.source + 1}`} className="text-envtext underline-offset-2 hover:underline">
                      [{fact.source + 1}]
                    </a>
                  </sup>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {questions.length > 0 && (
        <div className={facts.length ? "mt-8" : undefined}>
          <h3 className="text-lg">{t("world.question")}</h3>
          <ul className="mt-2 space-y-1">
            {questions.map((question) => (
              <li key={question}>{question}</li>
            ))}
          </ul>
          <Link href={`/contact?about=${world.slug}`} className="link mt-2 text-envtext">
            {t("world.answer")}
          </Link>
        </div>
      )}
      {sources.length > 0 && (
        <div className={facts.length || questions.length ? "mt-8" : undefined}>
          <h3 className="eyebrow">{t("world.sources")}</h3>
          <ol className="mt-3 space-y-1.5 text-sm">
            {sources.map((source, i) => (
              <li key={source.url} id={`source-${i + 1}`} className="flex scroll-mt-24 gap-2">
                <span className="font-semibold tabular-nums">[{i + 1}]</span>
                <span className="flex min-w-0 flex-wrap items-baseline gap-x-3">
                  <OutsideLink href={source.url}>{source.title}</OutsideLink>
                  <bdi className="text-muted">
                    {source.publisher}
                    {source.date ? `, ${source.date}` : ""}
                  </bdi>
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
      {links.length > 0 && (
        <div className="mt-8">
          <h3 className="eyebrow">{t("world.elsewhere")}</h3>
          <ul className="mt-3 space-y-2 text-sm">
            {links.map((link) => {
              const href = webLink(link.url);
              return (
                <li key={link.id} className="flex gap-2.5">
                  <FileText size={16} aria-hidden="true" className="mt-1 shrink-0 text-envtext" />
                  <span className="flex min-w-0 flex-wrap items-baseline gap-x-3">
                    {href ? <OutsideLink href={href}>{link.title}</OutsideLink> : <bdi>{link.title}</bdi>}
                    {link.creator && <bdi className="text-muted">{link.creator}</bdi>}
                    {link.license && <bdi className="text-muted">{link.license}</bdi>}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Section>
  );
}

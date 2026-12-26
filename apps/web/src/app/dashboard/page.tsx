import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Offline } from "@/components/Offline";
import { KeptPieces } from "@/components/space/KeptPieces";
import { OwnWall, type CraftLook } from "@/components/space/OwnWall";
import { Part } from "@/components/space/Part";
import { SavedList } from "@/components/space/SavedList";
import { StarMark } from "@/components/space/StarMark";
import { EnvScope, Meter, Notice } from "@/components/ui";
import { Words } from "@/i18n/Words";
import type { Key } from "@/i18n/messages";
import { signInHref } from "@/lib/door";
import { clock, formatDate } from "@/lib/format";
import { loomRef, type LoomRef } from "@/lib/kept";
import { HOUSE, originOf } from "@/lib/learn";
import { getI18n, serverApi, serverRead } from "@/lib/server";
import {
  adviceKind,
  countWall,
  courseDoor,
  laidOrder,
  markHow,
  skillGroups,
  type Advice,
  type Board,
  type KeptPiece,
  type NoteRow,
  type Profile,
  type SavedItem,
} from "@/lib/space";
import type { Atlas } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.dashboard"), robots: { index: false, follow: false } };
}

type T = (key: Key, vars?: Record<string, string | number>) => string;

/** A name in another language keeps its own direction inside a sentence of the page. */
const apart = (text: string | undefined) => `\u2068${text ?? ""}\u2069`;
const NOTES_SHOWN = 4;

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

export default async function DashboardPage() {
  const [{ t, locale }, board, atlas, kept, saved, notes, profile] = await Promise.all([
    getI18n(),
    serverRead<Board>("/dashboard", { asUser: true }),
    serverApi<Atlas>("/atlas"),
    serverApi<KeptPiece[]>("/projects", { asUser: true }),
    serverApi<SavedItem[]>("/bookmarks", { asUser: true }),
    serverApi<NoteRow[]>("/notes", { asUser: true }),
    serverApi<Profile>("/users/me/profile", { asUser: true }),
  ]);
  if (board.status === 401) redirect(signInHref("/dashboard"));
  if (!board.data || !atlas) return <Offline />;
  const { courses, skills, recommendations, achievements } = board.data;

  const bySlug = new Map(atlas.crafts.map((craft) => [craft.slug, craft]));
  const byId = new Map(atlas.crafts.map((craft) => [craft.id, craft]));
  const looks: Record<string, CraftLook> = Object.fromEntries(
    atlas.crafts.map((c) => [c.slug, { name: c.name, accent: c.environment.accent, accent2: c.environment.accent2 }]),
  );
  const wall = laidOrder(board.data.wall);
  const count = countWall(wall);
  const said = (language: string | undefined) => (language && language !== locale ? { lang: language } : {});

  // a cloth is drawn with the yarns of its own loom, so each loom a piece was kept on is read once
  const loomSlugs = [
    ...new Set((kept ?? []).filter((piece) => piece.kind === "loom").map((piece) => piece.workshop)),
  ].slice(0, 6);
  const looms: Record<string, LoomRef> = {};
  await Promise.all(
    loomSlugs.map(async (slug) => {
      const ref = loomRef(
        (await serverApi<{ definition: unknown }>(`/workshops/${encodeURIComponent(slug)}`))?.definition,
      );
      if (ref) looms[slug] = ref;
    }),
  );

  const [first, ...then] = recommendations;
  const groups = skillGroups(skills);
  const reached = achievements.filter((mark) => mark.earned_at).length;
  const lead =
    count.done === 0
      ? t("space.board.leadNone")
      : count.done === count.total
        ? t("space.board.leadAll")
        : t("space.board.lead", { done: count.done, total: count.total });
  const unreachable = (
    <Notice tone="warn" title={t("state.failed")}>
      {t("state.offline")}
    </Notice>
  );
  const parts = [
    { id: "courses", label: t("space.board.nav.courses") },
    { id: "skills", label: t("space.board.nav.skills") },
    { id: "achievements", label: t("space.marks.title") },
    { id: "projects", label: t("space.board.nav.kept") },
    { id: "saved", label: t("space.board.nav.saved") },
    { id: "notes", label: t("space.board.nav.notes") },
  ];

  return (
    <Words of={["space"]}>
      <div className="wrap pb-16 pt-10 lg:pt-12">
        <header>
          <h1 className="text-[2.5rem]">{t("space.board.title")}</h1>
          <p className="mt-3 text-lg">{lead}</p>
          <p className="mt-1 max-w-[72ch] text-muted">
            {t("space.board.rule")} {t("space.board.grows")}
          </p>
        </header>

        <div className="mt-8 grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            {wall.length === 0 ? (
              <Notice>{t("space.board.nothingOpen")}</Notice>
            ) : (
              <OwnWall pieces={wall} crafts={looks} />
            )}
          </div>

          <aside aria-labelledby="next-title" className="min-w-0">
            <h2 id="next-title" className="text-[1.5rem]">
              {t("space.advice.title")}
            </h2>
            {!first ? (
              <div className="mt-4 border-t border-line pt-4">
                <p className="font-medium">{t("space.advice.none")}</p>
                <p className="mt-2 text-[0.95rem] text-muted">{t("space.advice.noneBody")}</p>
                <Link href="/contribute" className="btn btn-ghost btn-sm mt-4">
                  {t("nav.contribute")}
                </Link>
              </div>
            ) : (
              <>
                <div className="mt-4 border-t border-line pt-4">
                  <p className="text-sm text-muted">{why(t, first)}</p>
                  <p className="display mt-1 text-[1.35rem] leading-snug">
                    <bdi {...said(first.language)}>{first.title}</bdi>
                  </p>
                  {whyBody(t, first) && <p className="mt-2 text-[0.95rem] text-muted">{whyBody(t, first)}</p>}
                  <Link href={first.href} className="btn btn-env mt-5">
                    {t(`space.advice.go.${adviceKind(first.reason)}`)}
                  </Link>
                </div>
                {then.length > 0 && (
                  <div className="mt-8">
                    <h3
                      className="text-sm font-semibold text-muted"
                      style={{ fontFamily: "var(--font-sans)", letterSpacing: 0 }}
                    >
                      {t("space.advice.then")}
                    </h3>
                    <ol className="mt-2 divide-y divide-[var(--line)] border-y border-line">
                      {then.map((advice) => (
                        <li key={advice.href} className="py-3">
                          <p className="text-sm text-muted">{why(t, advice)}</p>
                          <Link href={advice.href} className="font-medium underline-offset-4 hover:underline">
                            <bdi {...said(advice.language)}>{advice.title}</bdi>
                          </Link>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </>
            )}
          </aside>
        </div>

        <nav aria-label={t("space.board.sections")} className="mt-12">
          <ul className="flex flex-wrap gap-x-7 gap-y-1 text-[0.95rem] font-medium">
            {parts.map((part) => (
              <li key={part.id}>
                <a href={`#${part.id}`} className="inline-block py-2 underline-offset-4 hover:underline">
                  {part.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-2">
          <Part id="courses" title={t("space.courses.title")}>
            {courses.length === 0 ? (
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <p className="text-muted">{t("space.courses.empty")}</p>
                <Link href="/courses" className="btn btn-ghost btn-sm">
                  {t("space.courses.browse")}
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--line)] border-y border-line">
                {courses.map((course) => {
                  const craft = byId.get(course.craft_id);
                  const door = courseDoor(course);
                  const done = course.progress?.completed_lessons.length ?? 0;
                  return (
                    <li key={course.id}>
                      <EnvScope
                        env={craft?.environment ?? HOUSE}
                        className="grid items-center gap-x-8 gap-y-3 py-4 sm:grid-cols-[minmax(0,1fr)_12rem_auto]"
                      >
                        <div className="min-w-0">
                          <p>
                            <Link
                              href={`/courses/${course.slug}`}
                              className="font-semibold underline-offset-4 hover:underline"
                            >
                              <bdi {...said(course.served_language)}>{course.title}</bdi>
                            </Link>
                          </p>
                          <p className="mt-0.5 flex flex-wrap gap-x-4 text-sm text-muted">
                            {craft && <span>{craft.name}</span>}
                            {originOf(course) === "sample" && <span>{t("learn.origin.sample")}</span>}
                            {course.last_accessed_at && (
                              <span>
                                {t("space.courses.lastOpened", { date: formatDate(course.last_accessed_at, locale) })}
                              </span>
                            )}
                          </p>
                        </div>
                        <div>
                          <Meter value={course.percent} label={course.title} />
                          <p className="mt-1.5 text-xs text-muted">
                            {course.completed
                              ? t("learn.card.finished")
                              : t("learn.card.done", { done, total: course.lesson_count })}
                          </p>
                        </div>
                        <Link href={door.href} className="btn btn-ghost btn-sm justify-self-start">
                          {t(
                            door.state === "continue"
                              ? "learn.card.resume"
                              : door.state === "again"
                                ? "learn.card.again"
                                : "learn.card.start",
                          )}
                        </Link>
                      </EnvScope>
                    </li>
                  );
                })}
              </ul>
            )}
          </Part>

          <Part
            id="skills"
            title={t("space.skills.title")}
            note={
              <>
                <p>{t("space.skills.body")}</p>
                {skills.length > 0 && (
                  <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[var(--fg)]">
                    {(["solid", "growing", "untouched"] as const).map((state) => (
                      <div key={state} className="contents">
                        <dt>{t(`space.skills.${state}`)}</dt>
                        <dd className="tabular-nums">{skills.filter((skill) => skill.state === state).length}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </>
            }
          >
            {groups.length === 0 ? (
              <p className="text-muted">{t("space.skills.empty")}</p>
            ) : (
              <div className="space-y-9">
                {groups.map((group) => {
                  const craft = bySlug.get(group.craft);
                  return (
                    <div key={group.craft}>
                      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                        <h3 className="text-lg">{group.name}</h3>
                        <Link
                          href={`/crafts/${group.craft}`}
                          className="text-sm font-medium underline underline-offset-4"
                        >
                          {t("space.skills.craft")}
                        </Link>
                      </div>
                      <ul className="mt-3 grid gap-x-10 border-t border-line md:grid-cols-2">
                        {group.skills.map((skill) => (
                          <li key={skill.id} className="flex items-start gap-3 border-b border-line py-3">
                            <StarMark
                              state={skill.state === "solid" ? "laid" : skill.state === "growing" ? "begun" : "pencil"}
                              accent={craft?.environment.accent}
                              accent2={craft?.environment.accent2}
                              size={22}
                              className="mt-0.5 text-muted"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="font-medium">
                                <bdi {...said(skill.language)}>{skill.name}</bdi>
                              </p>
                              <p className="flex flex-wrap gap-x-4 text-sm text-muted">
                                <span className="font-medium text-[var(--fg)]">{t(`space.skills.${skill.state}`)}</span>
                                <span>
                                  {t("space.skills.proven", { proven: skill.proven, exercises: skill.exercises })}
                                </span>
                              </p>
                              {/* where people slip is said for a skill the learner has tried and not yet shown: that is when it helps */}
                              {skill.state === "growing" && skill.mistakes.length > 0 && (
                                <details className="mt-1 text-sm">
                                  <summary className="w-fit cursor-pointer text-muted underline-offset-4 hover:underline">
                                    {t("space.skills.mistakes")}
                                  </summary>
                                  <ul className="mt-2 space-y-2" {...said(skill.language)}>
                                    {skill.mistakes.map((mistake) => (
                                      <li key={mistake.text} className="border-s-2 border-line ps-3">
                                        <p>{mistake.text}</p>
                                        <p className="text-muted">
                                          <span
                                            className="font-medium"
                                            {...(skill.language !== locale ? { lang: locale } : {})}
                                          >
                                            {t("space.skills.instead")}:
                                          </span>{" "}
                                          {mistake.remedy}
                                        </p>
                                      </li>
                                    ))}
                                  </ul>
                                </details>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            )}
          </Part>

          <Part
            id="achievements"
            title={t("space.marks.title")}
            note={
              <p className="tabular-nums">{t("space.marks.count", { done: reached, total: achievements.length })}</p>
            }
          >
            <ul className="grid gap-x-10 border-t border-line md:grid-cols-2">
              {achievements.map((mark) => {
                const key = `achievement.${mark.code}` as Key;
                const name = t(key);
                const how = markHow(mark.code, wall);
                return (
                  <li key={mark.code} className="flex items-start gap-3 border-b border-line py-3">
                    <StarMark state={mark.earned_at ? "laid" : "pencil"} size={22} className="mt-0.5 text-muted" />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-baseline justify-between gap-x-4">
                        <span className="font-medium">{name === key ? mark.code : name}</span>
                        <span className="text-sm">
                          {mark.earned_at ? (
                            t("space.marks.reached", { date: formatDate(mark.earned_at, locale) })
                          ) : (
                            <span className="text-muted">{t("space.marks.notYet")}</span>
                          )}
                        </span>
                      </p>
                      {how && (
                        <p className="text-sm text-muted">
                          {how.how === "exercise"
                            ? t("space.marks.how.exercise", { bench: apart(how.bench), exercise: apart(how.exercise) })
                            : how.how === "every_challenge"
                              ? t("space.marks.how.every_challenge", { bench: apart(how.bench) })
                              : t(`space.marks.how.${how.how}`)}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </Part>

          <Part id="projects" title={t("space.kept.title")}>
            {kept ? (
              <KeptPieces initial={kept} looms={looms} pageOn={profile?.portfolio_public ?? false} />
            ) : (
              unreachable
            )}
          </Part>

          <Part id="saved" title={t("space.saved.title")}>
            {saved ? <SavedList initial={saved} /> : unreachable}
          </Part>

          <Part id="notes" title={t("space.notes.title")}>
            {!notes ? (
              unreachable
            ) : notes.length === 0 ? (
              <p className="max-w-[52ch] text-muted">{t("space.notes.empty")}</p>
            ) : (
              <>
                <ul className="divide-y divide-[var(--line)] border-y border-line">
                  {notes.slice(0, NOTES_SHOWN).map((note) => (
                    <li key={note.id} className="py-4">
                      <p className="max-w-[70ch] whitespace-pre-line" dir="auto">
                        {note.content}
                      </p>
                      <p className="mt-1.5 flex flex-wrap gap-x-4 text-sm text-muted">
                        <Link
                          href={note.at_seconds !== null ? `${note.href}?t=${Math.floor(note.at_seconds)}` : note.href}
                          className="font-medium text-[var(--fg)] underline underline-offset-4"
                        >
                          <bdi>{note.lesson_title}</bdi>
                        </Link>
                        {note.at_seconds !== null && (
                          <span className="tabular-nums">{t("space.notes.at", { time: clock(note.at_seconds) })}</span>
                        )}
                        <span>{formatDate(note.updated_at, locale)}</span>
                      </p>
                    </li>
                  ))}
                </ul>
                {notes.length > NOTES_SHOWN && (
                  <p className="mt-3 text-sm text-muted">{t("space.notes.more", { n: notes.length - NOTES_SHOWN })}</p>
                )}
              </>
            )}
          </Part>
        </div>
      </div>
    </Words>
  );
}

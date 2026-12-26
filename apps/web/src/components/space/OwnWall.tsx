"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { BookOpen, Check, Hammer, Pencil } from "lucide-react";
import { StarMark } from "@/components/space/StarMark";
import { useT } from "@/i18n/client";
import { cx, formatDate } from "@/lib/format";
import { runs, type WallPiece } from "@/lib/space";
import { ownWall, stepSeat } from "@/lib/wall/own";
import { PITCH } from "@/lib/wall/pattern";

/** How a craft glazes its stars: the two colours of its own workshop. */
export interface CraftLook {
  name: string;
  accent: string;
  accent2: string;
}

const IVORY = "#EDE4D0";
const ARMS = ["#DCE5D5", "#E3CDA6"] as const;
const JOINT = "#2B2219";
const HOUSE: CraftLook = { name: "", accent: "#27594D", accent2: "#B58B50" };
/** Where the browser keeps the date of the last star this learner saw laid: nothing else, and it never leaves the device. */
const SEEN = "athar:wall:seen";
/** A pointer resting on a star waits this long for its name; once a name is up, the next ones follow at once. */
const REST = 120;

/**
 * A learner's own wall. Each star is a lesson or an exercise, in pencil until it is proved;
 * then the star is laid in the colours of its craft, with the arms of the crosses around it.
 * `pieces` come in the order they are laid.
 */
export function OwnWall({ pieces, crafts }: { pieces: WallPiece[]; crafts: Record<string, CraftLook> }) {
  const { t, locale, dir } = useT();
  const router = useRouter();
  const rtl = dir === "rtl";
  const wall = useMemo(() => ownWall(pieces.length, { rtl }), [pieces.length, rtl]);
  const first = Math.max(
    0,
    pieces.findIndex((p) => !p.done),
  );
  const [focus, setFocus] = useState(first);
  const [active, setActive] = useState<number | null>(null);
  const [fresh, setFresh] = useState<ReadonlySet<number>>(new Set());
  // React types an <a> inside an <svg> as an HTML link; only its focus() is used here, which both kinds have
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  /** what last pointed at the wall: a mouse, a finger, or the keyboard */
  const hand = useRef("mouse");
  const resting = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hint = useId();
  const sheen = `sheen-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  // the stars laid since the last visit catch the light once
  useEffect(() => {
    const laid = pieces
      .map((p, i) => [i, p.at] as const)
      .filter((row): row is readonly [number, string] => Boolean(row[1]) && pieces[row[0]].done);
    if (laid.length === 0) return;
    let seen = "";
    try {
      seen = window.localStorage.getItem(SEEN) ?? "";
    } catch {
      /* a browser that keeps nothing still shows the wall */
    }
    const latest = laid.reduce((most, [, at]) => (at > most ? at : most), "");
    if (latest > seen) {
      setFresh(
        new Set(
          laid
            .filter(([, at]) => at > seen)
            .sort((a, b) => a[1].localeCompare(b[1]))
            .slice(-12)
            .map(([i]) => i),
        ),
      );
      try {
        window.localStorage.setItem(SEEN, latest);
      } catch {
        /* same */
      }
    }
  }, [pieces]);
  useEffect(
    () => () => {
      if (resting.current) clearTimeout(resting.current);
    },
    [],
  );
  // a name stays up while a finger reads it; touching anything that is not a star or that name puts it away
  useEffect(() => {
    if (active === null) return;
    const away = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (!target?.closest?.(".wall-star, .wall-tip")) setActive(null);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [active]);

  const done = pieces.filter((p) => p.done).length;
  const crews = useMemo(() => runs(pieces), [pieces]);
  const look = (piece: WallPiece) => (piece.craft_slug && crafts[piece.craft_slug]) || HOUSE;
  // words that are not in the language of the page say which language they are in
  const said = (language: string) => (language !== locale ? { lang: language } : {});
  const [x0, y0, width, height] = wall.box;
  // the links follow the order of the pieces, not the side the wall starts from: a screen reader meets them as they are laid
  const seated = wall.stars.filter((star) => star.seat !== null).sort((a, b) => a.seat! - b.seat!);
  const laid = (arm: { between: readonly (number | null)[] }) =>
    arm.between.some((seat) => seat !== null && pieces[seat].done);
  const laidArms = [0, 1].map((tone) =>
    wall.arms
      .filter((arm) => arm.tone === tone && laid(arm))
      .map((arm) => arm.d)
      .join(""),
  );
  const drawnArms = wall.arms
    .filter((arm) => !laid(arm))
    .map((arm) => arm.d)
    .join("");

  const show = (seat: number | null, wait = false) => {
    if (resting.current) clearTimeout(resting.current);
    resting.current = null;
    if (wait) resting.current = setTimeout(() => setActive(seat), REST);
    else setActive(seat);
  };
  const move = (e: KeyboardEvent<HTMLAnchorElement>, seat: number) => {
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const back = rtl ? "ArrowRight" : "ArrowLeft";
    if (e.key === "Escape") return show(null); // the name can always be put away without leaving the star
    const step =
      e.key === forward
        ? "forward"
        : e.key === back
          ? "back"
          : e.key === "ArrowUp"
            ? "up"
            : e.key === "ArrowDown"
              ? "down"
              : e.key === "Home"
                ? "first"
                : e.key === "End"
                  ? "last"
                  : null;
    if (!step) return;
    e.preventDefault();
    hand.current = "keyboard";
    const next = stepSeat(seat, step, pieces.length, wall.cols);
    setFocus(next);
    links.current[next]?.focus();
  };
  const open = (e: MouseEvent<HTMLAnchorElement>, seat: number) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // a new tab is the browser's business
    e.preventDefault();
    // a finger first asks what the star is: its name appears, and the name is the link
    if (hand.current === "touch" && active !== seat) return show(seat);
    router.push(pieces[seat].href);
  };

  const shown = active !== null ? pieces[active] : null;
  const at = active !== null ? wall.stars.find((star) => star.seat === active)! : null;
  const state = (piece: WallPiece) =>
    !piece.done
      ? t("space.wall.notYet")
      : piece.kind === "challenge" && piece.score !== null
        ? t("space.wall.passedWith", { score: Math.round(piece.score), date: formatDate(piece.at, locale) })
        : t("space.wall.laidOn", { date: formatDate(piece.at, locale) });
  const kind = (piece: WallPiece) => t(piece.kind === "lesson" ? "space.wall.lesson" : "space.wall.exercise");
  const below = at?.row === 0; // the first row has no room above it
  // A name sits centred on its star. Beside an edge it leans inwards, and on the edge itself it is held to the wall's side:
  // the wall is measured from its left here, whichever way the page reads, because a star's column is.
  const side = !at ? null : at.col === 0 ? "left" : at.col === wall.cols - 1 ? "right" : null;
  const lean = !at
    ? 50
    : side === "left"
      ? 0
      : side === "right"
        ? 100
        : at.col === 1
          ? 30
          : at.col === wall.cols - 2
            ? 70
            : 50;

  return (
    <div>
      <div className="hero relative" onPointerLeave={() => hand.current !== "touch" && show(null)}>
        <svg
          viewBox={`${x0} ${y0} ${width} ${height}`}
          className="block h-auto w-full"
          role="group"
          aria-label={t("space.wall.label", { done, total: pieces.length })}
          aria-describedby={hint}
        >
          <defs>
            <linearGradient id={sheen} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity="0.34" />
              <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* the crosses nobody has reached yet are only drawn */}
          <path
            d={drawnArms}
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
            opacity="0.26"
          />
          <g stroke={JOINT} strokeWidth="0.06" strokeLinejoin="round">
            {laidArms.map((d, tone) => d && <path key={tone} d={d} fill={ARMS[tone]} />)}
          </g>
          {seated.map((star, n) => {
            const seat = star.seat!;
            const piece = pieces[seat];
            const colours = look(piece);
            return (
              <a
                key={seat}
                href={piece.href}
                ref={(el) => {
                  links.current[seat] = el;
                }}
                tabIndex={seat === focus ? 0 : -1}
                aria-label={`${piece.title}. ${kind(piece)}, ${piece.within}. ${state(piece)}`}
                className="wall-star"
                data-on={seat === active}
                onKeyDown={(e) => move(e, seat)}
                onClick={(e) => open(e, seat)}
                onPointerDown={(e) => {
                  hand.current = e.pointerType;
                }}
                onPointerEnter={(e) => {
                  if (e.pointerType !== "touch") {
                    hand.current = e.pointerType;
                    show(seat, active === null);
                  }
                }}
                onFocus={(e) => {
                  setFocus(seat);
                  // only the keyboard names a star by focusing it: a finger's press focuses it too, and must first ask, not open
                  if (e.currentTarget.matches(":focus-visible")) {
                    hand.current = "keyboard";
                    show(seat);
                  }
                }}
                onBlur={(e) => {
                  // pressing the name itself takes the focus from the star: the name must still be there when the press ends
                  if (hand.current === "touch" || (e.relatedTarget as Element | null)?.closest?.(".wall-tip")) return;
                  setActive((now) => (now === seat ? null : now));
                }}
              >
                {piece.done ? (
                  <g stroke={JOINT} strokeWidth="0.06" strokeLinejoin="round">
                    <path d={star.points} fill={IVORY} />
                    <path d={star.almonds} fill={colours.accent2} />
                    <path d={star.heart} fill={colours.accent} />
                    <path d={star.heart + star.almonds} fill={`url(#${sheen})`} stroke="none" />
                    {fresh.has(seat) && (
                      <path
                        d={star.ring}
                        fill="#fff"
                        stroke="none"
                        className="star-new"
                        style={{ animationDelay: `${(n % 12) * 60}ms` }}
                      />
                    )}
                  </g>
                ) : (
                  <path
                    d={star.heart + star.almonds + star.points}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1"
                    strokeDasharray="3 2.5"
                    vectorEffect="non-scaling-stroke"
                    opacity="0.34"
                  />
                )}
                <path
                  d={star.ring}
                  className="wall-ring"
                  fill="transparent"
                  stroke="transparent"
                  strokeWidth="2.5"
                  vectorEffect="non-scaling-stroke"
                  strokeLinejoin="round"
                />
              </a>
            );
          })}
        </svg>
        <p id={hint} className="sr-only">
          {t("space.wall.keys")}
        </p>

        {shown && at && (
          <div
            className="pointer-events-none absolute z-10"
            style={{
              left: side === "left" ? 4 : side === "right" ? undefined : `${((at.x - x0) / width) * 100}%`,
              right: side === "right" ? 4 : undefined,
              top: `${((at.y + (below ? PITCH / 2 : -PITCH / 2) - y0) / height) * 100}%`,
              transform: `translate(${side ? "0" : `-${lean}%`}, ${below ? "6px" : "calc(-100% - 6px)"})`,
            }}
          >
            <Link
              href={shown.href}
              tabIndex={-1}
              data-instant={hand.current === "keyboard"}
              className="wall-tip cut cut-sm pointer-events-auto block w-max max-w-[min(17rem,78vw)] bg-[var(--fg)] px-3 py-2 text-sm text-[var(--bg)]"
              style={{ "--tip-origin": `${lean}% ${below ? "0%" : "100%"}` } as CSSProperties}
            >
              <span className="flex items-center gap-1.5 text-xs opacity-80">
                {shown.kind === "lesson" ? (
                  <BookOpen size={12} aria-hidden="true" />
                ) : (
                  <Hammer size={12} aria-hidden="true" />
                )}
                <span className="font-semibold">{kind(shown)}</span>
                <bdi {...said(shown.within_language)}>{shown.within}</bdi>
              </span>
              <span className="mt-0.5 block font-semibold">
                <bdi {...said(shown.language)}>{shown.title}</bdi>
              </span>
              <span className="mt-0.5 flex items-center gap-1.5 text-xs opacity-80">
                {shown.done ? <Check size={12} aria-hidden="true" /> : <Pencil size={12} aria-hidden="true" />}
                {state(shown)}
              </span>
            </Link>
          </div>
        )}
      </div>

      {/* each craft glazes its stars in its own two colours: the legend names them, and counts what is laid */}
      <ul className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        {crews.map((run) => {
          const colours = (run.craft && crafts[run.craft]) || HOUSE;
          return (
            <li key={run.craft ?? "other"} className="flex items-center gap-2">
              <StarMark state="laid" accent={colours.accent} accent2={colours.accent2} />
              <span className="font-medium">{colours.name || t("space.wall.otherCraft")}</span>
              <span className="tabular-nums text-muted">
                {t("space.wall.of", { done: run.done, total: run.pieces.length })}
              </span>
            </li>
          );
        })}
        <li className="flex items-center gap-2 text-muted">
          <StarMark state="pencil" />
          {t("space.wall.legendPencil")}
        </li>
      </ul>

      <details className="mt-4 border-t border-line pt-3">
        <summary className="w-fit cursor-pointer text-sm font-semibold underline-offset-4 hover:underline">
          {t("space.wall.asList")}
        </summary>
        <div className="mt-5 grid gap-x-10 gap-y-8 md:grid-cols-2">
          {crews.map((run) => {
            const colours = (run.craft && crafts[run.craft]) || HOUSE;
            return (
              <section key={run.craft ?? "other"}>
                <h3 className="flex flex-wrap items-baseline gap-x-2 text-base font-semibold">
                  <span
                    className="inline-block h-3 w-3 shrink-0 self-center"
                    style={{ background: colours.accent }}
                    aria-hidden="true"
                  />
                  {colours.name || t("space.wall.otherCraft")}
                  <span className="text-sm font-normal tabular-nums text-muted">
                    {t("space.wall.of", { done: run.done, total: run.pieces.length })}
                  </span>
                </h3>
                <ul className="mt-2 divide-y divide-[var(--line)] border-y border-line">
                  {run.pieces.map((piece) => (
                    <li key={piece.href} className="flex items-start gap-3 py-2">
                      <span
                        className={cx(
                          "mt-0.5 grid h-6 w-6 shrink-0 place-items-center",
                          piece.done
                            ? "bg-[var(--fg)] text-[var(--bg)]"
                            : "border border-dashed border-[var(--muted)] text-muted",
                        )}
                      >
                        {piece.done ? <Check size={13} aria-hidden="true" /> : <Pencil size={11} aria-hidden="true" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <Link href={piece.href} className="font-medium underline-offset-4 hover:underline">
                          <bdi {...said(piece.language)}>{piece.title}</bdi>
                        </Link>
                        <span className="flex flex-wrap gap-x-3 text-xs text-muted">
                          <span>{kind(piece)}</span>
                          <bdi {...said(piece.within_language)}>{piece.within}</bdi>
                          <span>{state(piece)}</span>
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </details>
    </div>
  );
}

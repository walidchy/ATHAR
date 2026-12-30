"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { flushSync } from "react-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronsLeft,
  ChevronsRight,
  Hand,
  History,
  Lightbulb,
  Maximize2,
  Minimize2,
  NotebookText,
  Package,
  Redo2,
  RotateCcw,
  Undo2,
  X,
} from "lucide-react";
import { Button } from "@/components/Button";
import { Star } from "@/components/Logo";
import { useTrouble } from "@/components/form";
import { Said } from "@/components/learn/tongue";
import { useToast } from "@/components/Providers";
import { Sign } from "@/components/Sign";
import { StarMark } from "@/components/space/StarMark";
import { GivenBy } from "@/components/studio/GivenBy";
import { ModelPlate } from "@/components/studio/ModelPlate";
import { Bar, EnvScope } from "@/components/ui";
import { Waiting } from "@/components/Waiting";
import { useT } from "@/i18n/client";
import { keepInAddress, queryOf } from "@/lib/address";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { signInHref } from "@/lib/door";
import { cx } from "@/lib/format";
import { useServed } from "@/lib/fresh";
import { keyOf } from "@/lib/keys";
import {
  heldState,
  startState,
  takeUp,
  writeDraft,
  type BenchProps,
  type Checked,
  type Reading,
  type Shop,
  type StudioChallenge,
} from "@/lib/studio";

type State = Record<string, unknown>;
/** Each bench keeps its own shape of state; the shell only carries it. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the shell cannot name every bench's state
type Bench = ComponentType<BenchProps<any>>;

/** One bench per kind of craft. Each is loaded only when its studio is opened. */
const BENCHES: Record<Shop["kind"], Bench> = {
  zellige: dynamic(() => import("./ZelligeBench").then((m) => m.ZelligeBench), { ssr: false, loading: Waiting }),
  loom: dynamic(() => import("./LoomBench").then((m) => m.LoomBench), { ssr: false, loading: Waiting }),
  woodworking: dynamic(() => import("./WoodBench").then((m) => m.WoodBench), { ssr: false, loading: Waiting }),
  process: dynamic(() => import("./ProcessBench").then((m) => m.ProcessBench), { ssr: false, loading: Waiting }),
};
/** The hand itself is at work, whatever the craft. */
const GestureBench: Bench = dynamic(() => import("./GestureBench").then((m) => m.GestureBench), {
  ssr: false,
  loading: Waiting,
});

/** One exercise as it stands on the bench. */
interface Work {
  past: State[];
  now: State;
  future: State[];
  /** how many hints were asked for */
  hints: number;
}
const begin = (shop: Shop, challenge: StudioChallenge, account: string | null): Work => ({
  past: [],
  now: takeUp(shop, challenge, account),
  future: [],
  hints: shop.sessions[challenge.id]?.hints_used ?? 0,
});

/** The form that keeps a finished piece, before anything is typed in it. */
const NO_PIECE = { title: "", isPublic: false, busy: false, done: false };

export function Studio({ shop }: { shop: Shop }) {
  const { t, tx } = useT();
  const address = useSearchParams();
  const { user } = useAuth();
  const toast = useToast();
  const trouble = useTrouble();
  const { model, neighbours } = shop;
  const exercises = shop.definition.challenges;
  const challenges = model ? [...exercises, model] : exercises;
  const [sessions, setSessions] = useServed(shop.sessions);
  /** The exercise its address asks for, or else the first one still to do. */
  const [id, setId] = useState(() => {
    const wanted = challenges.find((c) => c.id === address.get("challenge"));
    return (wanted ?? exercises.find((c) => !shop.sessions[c.id]?.passed) ?? exercises[0]).id;
  });
  const [projectSlug, setProjectSlug] = useState(
    () => shop.projects.find((p) => p.slug === address.get("project") && p.challenge === id)?.slug ?? null,
  );
  const challenge = challenges.find((c) => c.id === id) ?? challenges[0];
  const onModel = model !== null && id === model.id;
  const project = shop.projects.find((p) => p.slug === projectSlug) ?? null;
  /**
   * Every exercise opened in this visit, so that each is found again as it was left. The first one may
   * be read from this browser at once: a bench is never drawn by the server, so the page is the same.
   */
  const [works, setWorks] = useState<Record<string, Work>>(() => ({
    [id]: begin(shop, challenge, user?.id ?? null),
  }));
  const work = works[id];
  const hints = work.hints;
  /** The work as it would be written down: two states are the same when this is. */
  const text = useMemo(() => JSON.stringify(work.now), [work.now]);
  const [result, setResult] = useState<Checked | null>(null);
  const [reading, setReading] = useState<Reading | null>(null);
  /** The work the reading was made of, to say so when the work has moved on. */
  const [readOf, setReadOf] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wide, setWide] = useState(true);
  const [full, setFull] = useState(false);
  const [keeping, setKeeping] = useState(NO_PIECE);
  const root = useRef<HTMLDivElement>(null);
  const brief = useRef<HTMLHeadingElement>(null);
  const keptLink = useRef<HTMLAnchorElement>(null);
  const group = useRef<{ name: string; at: number }>({ name: "", at: 0 });
  const asked = useRef(0);
  /** Grows when the exercise changes or is started over: an answer from before is no longer wanted. */
  const era = useRef(0);
  const lastAsk = useRef<{ key: string; answer: Promise<Reading | null> } | null>(null);

  const title = (c: StudioChallenge) =>
    c.title ?? (c.id === "tools" ? t("studio.process.toolsTitle") : t("studio.process.orderTitle"));
  const story =
    challenge.story ?? (challenge.id === "tools" ? t("studio.process.toolsStory") : t("studio.process.orderStory"));

  // ------------------------------------------------------- the work, one exercise at a time
  const path = `/workshops/${shop.slug}`;
  const query = queryOf({ challenge: id, project: projectSlug });
  useEffect(() => keepInAddress(path, query), [path, query]);
  /** Signing in from here comes back to this exercise, where the draft kept on this device is waiting. */
  const door = signInHref(path + query);

  /** What was last written down of each exercise: the same work is not written twice, nor a bench nobody touched. */
  const written = useRef<Record<string, string>>({});
  const save = useCallback(
    (exercise: string, state: State, as: string) => {
      if (written.current[exercise] === as) return;
      written.current[exercise] = as;
      const by = user?.id ?? null;
      writeDraft(shop.slug, exercise, { state, by, sent: null });
      // the path of a hand stays in this browser: the account would not keep it
      if (!by || "trace" in state) return;
      api.put<{ kept_at: string }>(`/workshops/${shop.slug}/draft`, { challenge_id: exercise, state }).then(
        ({ kept_at }) =>
          written.current[exercise] === as && writeDraft(shop.slug, exercise, { state, by, sent: kept_at }),
        () => written.current[exercise] === as && delete written.current[exercise],
      );
    },
    [shop.slug, user],
  );
  // it is kept as it goes: in this browser always, in the account when there is one
  useEffect(() => {
    written.current[id] ??= JSON.stringify(heldState(shop, challenge, user?.id ?? null));
    const timer = window.setTimeout(() => save(id, work.now, text), 900);
    return () => window.clearTimeout(timer);
  }, [shop, id, challenge, user, work.now, text, save]);
  // and closing the page, or only turning away from it, is the last moment to write the rest down
  const last = useRef(() => save(id, work.now, text));
  useEffect(() => {
    last.current = () => save(id, work.now, text);
  });
  useEffect(() => {
    const away = () => document.visibilityState === "hidden" && last.current();
    document.addEventListener("visibilitychange", away);
    return () => {
      document.removeEventListener("visibilitychange", away);
      last.current();
    };
  }, []);

  /** What was said about the work so far no longer holds, and an answer still on its way comes too late. */
  const silence = () => {
    setReading(null);
    setReadOf(null);
    asked.current++;
    era.current++;
  };
  /** Opens an exercise, or a project made on one. The one in hand stays as it is for when the learner comes back. */
  const open = (challengeId: string, slug: string | null = null) => {
    if (challengeId === id && slug === projectSlug) return;
    save(id, work.now, text);
    const next = challenges.find((c) => c.id === challengeId)!;
    const found = works[challengeId] ?? begin(shop, next, user?.id ?? null);
    setWorks((all) => ({ ...all, [challengeId]: found }));
    setId(challengeId);
    setProjectSlug(slug);
    setResult(null);
    silence();
    setBusy(false);
    setKeeping(NO_PIECE);
    group.current = { name: "", at: 0 };
  };

  const change = useCallback((how: (work: Work) => Work) => setWorks((all) => ({ ...all, [id]: how(all[id]) })), [id]);
  const set = useCallback(
    (next: State, options?: { quiet?: boolean; group?: string }) => {
      const now = Date.now();
      const same = Boolean(options?.group) && group.current.name === options!.group && now - group.current.at < 1200;
      group.current = { name: options?.group ?? "", at: now };
      change((w) =>
        options?.quiet || same
          ? { ...w, now: next }
          : { ...w, past: [...w.past.slice(-80), w.now], now: next, future: [] },
      );
      setResult(null);
    },
    [change],
  );
  const undo = useCallback(() => {
    group.current = { name: "", at: 0 };
    change((w) =>
      w.past.length
        ? { ...w, past: w.past.slice(0, -1), now: w.past[w.past.length - 1], future: [w.now, ...w.future] }
        : w,
    );
  }, [change]);
  const redo = useCallback(
    () =>
      change((w) =>
        w.future.length ? { ...w, past: [...w.past, w.now], now: w.future[0], future: w.future.slice(1) } : w,
      ),
    [change],
  );
  const reset = () => {
    set(startState(shop.kind, challenge));
    silence();
    toast(t("studio.resetDone"));
  };

  /** The engine's reading of a state. Nothing is recorded, and the same work is never sent twice in a row. */
  const ask = useCallback(
    (state: State, options?: { quiet?: boolean }): Promise<Reading | null> => {
      const at = JSON.stringify(state);
      const key = `${id}:${hints}:${at}`;
      let answer = lastAsk.current?.key === key ? lastAsk.current.answer : null;
      if (!answer) {
        answer = api
          .post<Reading>(`/workshops/${shop.slug}/coach`, { challenge_id: id, state, hints_used: hints })
          .then(
            (read) => read as Reading | null,
            () => {
              if (lastAsk.current?.key === key) lastAsk.current = null;
              return null;
            },
          );
        lastAsk.current = { key, answer };
      }
      // a bench that only needs the report to draw itself asks quietly: the coach speaks when the learner asks
      if (options?.quiet) return answer;
      const turn = ++asked.current;
      return answer.then((read) => {
        if (read && turn === asked.current) {
          setReading(read);
          setReadOf(at);
        }
        return read;
      });
    },
    [shop.slug, id, hints],
  );

  // a project is checked while it is made: each step lights up when the engine agrees
  useEffect(() => {
    if (!project) return;
    const timer = window.setTimeout(() => void ask(work.now), 700);
    return () => window.clearTimeout(timer);
  }, [work.now, project, ask]);

  const check = useCallback(
    async (state: State) => {
      setBusy(true);
      const mine = era.current;
      try {
        const checked = await api.post<Checked>(`/workshops/${shop.slug}/validate`, {
          challenge_id: id,
          state,
          hints_used: hints,
        });
        // the exercise is judged and its star laid even when the learner has gone on to another one meanwhile
        if (checked.saved) {
          setSessions((all) => ({
            ...all,
            [id]: {
              state,
              best_score: checked.best_score ?? checked.score,
              passed: Boolean(all[id]?.passed || checked.passed),
              attempts: checked.attempts ?? 1,
              hints_used: hints,
              kept_at: checked.kept_at ?? "",
            },
          }));
        }
        for (const code of checked.earned) toast(t("achievement.earned", { name: tx(`achievement.${code}`, code) }));
        if (mine !== era.current) return;
        // a check outranks any reading still on its way
        asked.current++;
        setResult(checked);
        setReading({ ...checked.coach, verdict: checked });
        setReadOf(JSON.stringify(state));
      } catch (e) {
        // a piece of work the engine refuses is not a server that cannot be reached
        toast(trouble(e, { 400: t("studio.unread"), 422: t("studio.unread") }), "warn");
      } finally {
        if (mine === era.current) setBusy(false);
      }
    },
    [shop.slug, id, hints, setSessions, toast, trouble, t, tx],
  );

  const keep = async () => {
    setKeeping((k) => ({ ...k, busy: true }));
    try {
      await api.post("/projects", {
        workshop: shop.slug,
        challenge_id: id,
        title: keeping.title.trim() || (project?.title ?? title(challenge)),
        state: work.now,
        is_public: keeping.isPublic,
      });
      // the form that held the focus is gone: the way to the piece takes it
      flushSync(() => setKeeping((k) => ({ ...k, busy: false, done: true })));
      keptLink.current?.focus();
      toast(t("studio.kept"));
    } catch {
      setKeeping((k) => ({ ...k, busy: false }));
      toast(t("state.failed"), "warn");
    }
  };

  // ------------------------------------------------------------ keys and screen
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const typing = e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      if (e.key === "Enter") {
        e.preventDefault();
        void check(work.now);
      } else if (typing) return;
      else if (keyOf(e) === "z" && e.shiftKey) {
        e.preventDefault();
        redo();
      } else if (keyOf(e) === "z") {
        e.preventDefault();
        undo();
      } else if (keyOf(e) === "y") {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [check, work.now, undo, redo]);
  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen?.().catch(() => undefined);
  };
  // What the page says for a moment is laid over its lower edge, where the bar of Undo, Start over and the check
  // runs. The bar says how tall it is, on one row or folded on two, and "Undo brings your work back" is said
  // above the Undo button, not on it.
  const lowerBar = useCallback((bar: HTMLDivElement | null) => {
    if (!bar) return;
    const tell = () => document.body.style.setProperty("--lower-bar", `${bar.offsetHeight}px`);
    tell();
    const watch = new ResizeObserver(tell);
    watch.observe(bar);
    return () => {
      watch.disconnect();
      document.body.style.removeProperty("--lower-bar");
    };
  }, []);

  const Bench = challenge.gesture ? GestureBench : BENCHES[shop.kind];
  const verdict = reading?.verdict ?? null;
  const stale = Boolean(reading) && readOf !== null && readOf !== text;
  const next = onModel ? undefined : exercises[exercises.findIndex((c) => c.id === id) + 1];
  const session = sessions[id];
  const lesson = shop.lessons[id];
  const canKeep = Boolean(project) || onModel || challenge.level === "creative";
  const bookHref = `${path}/models`;
  /** A model made in this visit counts at once. */
  const made = shop.book.made + (model && sessions[model.id]?.passed && !shop.sessions[model.id]?.passed ? 1 : 0);
  const pathItems = challenges.map((c, i) => ({
    /** its place among the exercises; a model has none, it has its book */
    place: i < exercises.length ? i + 1 : null,
    key: c.id,
    challenge: c.id,
    project: null as string | null,
    label: title(c),
    level: c.level,
    minutes: c.minutes ?? 0,
    byHand: Boolean(c.gesture),
    /** made from a gesture someone gave: a practitioner's, or a sample from a demonstration account */
    from: c.given ? (c.given.sample ? ("sampleMark" as const) : ("mark" as const)) : null,
    language: c.given?.language,
    passed: Boolean(sessions[c.id]?.passed),
    tried: Boolean(sessions[c.id]?.attempts),
  }));

  /** One exercise in the list, or the model on the bench. */
  const row = (item: (typeof pathItems)[number]) => {
    const on = item.challenge === id && !projectSlug;
    return (
      <li key={item.key}>
        <button
          type="button"
          onClick={() => open(item.challenge)}
          aria-current={on ? "step" : undefined}
          aria-label={wide ? undefined : `${item.place ? `${item.place}. ` : ""}${item.label}`}
          title={item.label}
          className={cx(
            "flex w-full items-start gap-2.5 border-b border-line px-3 py-2.5 text-start transition-colors",
            on ? "bg-raise" : "hover:bg-raise/60",
          )}
        >
          <span className="flex shrink-0 flex-col items-center gap-0.5">
            <StarMark state={item.passed ? "laid" : item.tried ? "begun" : "pencil"} size={24} />
            {!wide && item.place && (
              <span className={cx("text-xs tabular-nums", on ? "font-semibold" : "text-muted")}>{item.place}</span>
            )}
          </span>
          {wide && (
            <span className="min-w-0">
              <span className={cx("block text-sm leading-snug", on && "font-semibold")}>
                <Said language={item.language}>{item.label}</Said>
              </span>
              <span className="flex flex-wrap gap-x-2.5 text-xs text-muted">
                {item.passed && <span className="font-semibold text-fg">{t("studio.passedBefore")}</span>}
                <span>{tx(`difficulty.${item.level}`, item.level)}</span>
                {item.minutes ? <span>{t("unit.min", { n: item.minutes })}</span> : null}
                {item.byHand && (
                  <span className="flex items-center gap-1">
                    <Hand size={13} aria-hidden="true" />
                    {item.from ? t(`studio.given.${item.from}`) : t("studio.gesture.byHand")}
                  </span>
                )}
              </span>
            </span>
          )}
        </button>
      </li>
    );
  };

  const body = (
    <div
      ref={root}
      data-immersive
      className={cx(
        "flex flex-col bg-bg text-fg",
        full ? "h-dvh overflow-y-auto lg:overflow-hidden" : "lg:h-[calc(100dvh-4.05rem)]",
      )}
    >
      {/* ------------------------------------------------------------------ bar */}
      <div
        className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-2.5 text-ivory"
        style={{ background: "var(--env-deep)" }}
      >
        {shop.craft && (
          <Link
            href={`/crafts/${shop.craft.slug}`}
            className="link-name inline-flex min-h-6 items-center gap-1.5 text-sm [text-box:trim-both_cap_alphabetic]"
            aria-label={t("studio.back", { name: shop.craft.name })}
          >
            <ArrowLeft size={16} aria-hidden="true" className="rtl:rotate-180" />
            <span className="hidden sm:inline">{shop.craft.name}</span>
          </Link>
        )}
        <h1 className="text-lg [text-box:trim-both_cap_alphabetic]">{shop.title}</h1>
        <select
          className="min-w-0 max-w-full flex-1 border border-ivory/30 bg-transparent px-2 py-1.5 text-sm lg:hidden [&>option]:bg-ivory [&>option]:text-char"
          aria-label={t("studio.exercises")}
          value={projectSlug ? `p:${projectSlug}` : id}
          onChange={(e) => {
            const v = e.target.value;
            if (v.startsWith("p:")) {
              const p = shop.projects.find((x) => x.slug === v.slice(2))!;
              open(p.challenge, p.slug);
            } else open(v);
          }}
        >
          {pathItems.map((item) => (
            <option key={item.key} value={item.challenge}>
              {item.place ? `${item.place}. ` : ""}
              {item.label}
              {item.passed ? " ✓" : ""}
            </option>
          ))}
          {shop.projects.map((p) => (
            <option key={p.slug} value={`p:${p.slug}`}>
              {t("studio.project")}: {p.title}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={toggleFull}
          className="tool tool-bare ms-auto border-ivory/30 hover:bg-ivory/10"
          aria-pressed={full}
        >
          {full ? <Minimize2 size={15} aria-hidden="true" /> : <Maximize2 size={15} aria-hidden="true" />}
          <span className="hidden sm:inline">{full ? t("studio.leaveFullscreen") : t("studio.fullscreen")}</span>
        </button>
      </div>

      <div
        className={cx(
          "grid min-h-0 flex-1",
          wide ? "lg:grid-cols-[15.5rem_minmax(0,1fr)_22rem]" : "lg:grid-cols-[3rem_minmax(0,1fr)_22rem]",
        )}
      >
        {/* ---------------------------------------------------------------- path */}
        <nav
          className="hidden min-h-0 flex-col border-e border-line bg-card lg:flex"
          aria-label={t("studio.exercises")}
        >
          <button
            type="button"
            onClick={() => setWide(!wide)}
            className="flex items-center gap-2 border-b border-line px-3 py-2.5 text-sm font-semibold text-muted hover:text-fg"
            aria-expanded={wide}
          >
            {wide ? (
              <ChevronsLeft size={16} aria-hidden="true" className="rtl:rotate-180" />
            ) : (
              <ChevronsRight size={16} aria-hidden="true" className="rtl:rotate-180" />
            )}
            {wide ? t("studio.exercises") : <span className="sr-only">{t("studio.showPath")}</span>}
          </button>
          <ol className="min-h-0 flex-1 overflow-y-auto">
            {pathItems.filter((item) => item.place).map(row)}
            {shop.projects.map((p) => {
              const on = projectSlug === p.slug;
              return (
                <li key={p.slug}>
                  <button
                    type="button"
                    onClick={() => open(p.challenge, p.slug)}
                    aria-current={on ? "step" : undefined}
                    aria-label={wide ? undefined : `${t("studio.project")}: ${p.title}`}
                    title={p.title}
                    className={cx(
                      "flex w-full items-start gap-2.5 border-b border-line px-3 py-2.5 text-start transition-colors",
                      on ? "bg-raise" : "hover:bg-raise/60",
                    )}
                  >
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center text-envtext">
                      <Package size={15} aria-hidden="true" />
                    </span>
                    {wide && (
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold text-muted">{t("studio.project")}</span>
                        <span className={cx("block text-sm leading-snug", on && "font-semibold")}>{p.title}</span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
            {shop.book.models > 0 && (
              <li>
                <Link
                  href={bookHref}
                  aria-label={wide ? undefined : t("studio.book.title")}
                  title={t("studio.book.title")}
                  className="flex w-full items-start gap-2.5 border-b border-line px-3 py-2.5 transition-colors hover:bg-raise/60"
                >
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center text-envtext">
                    <NotebookText size={15} aria-hidden="true" />
                  </span>
                  {wide && (
                    <span className="min-w-0">
                      <span className="block text-sm leading-snug">{t("studio.book.title")}</span>
                      <span className="block text-xs text-muted">
                        {t("studio.book.made", { made, n: shop.book.models })}
                      </span>
                    </span>
                  )}
                </Link>
              </li>
            )}
            {pathItems.filter((item) => !item.place).map(row)}
          </ol>
        </nav>

        {/* ----------------------------------------------------------- workspace */}
        <section data-workspace="" className="flex min-h-0 min-w-0 flex-col">
          <div className="relative lg:min-h-0 lg:flex-1 lg:overflow-hidden">
            <Bench
              key={`${id}:${projectSlug ?? ""}`}
              shop={shop}
              challenge={challenge}
              state={work.now}
              set={set}
              reading={reading}
              ask={ask}
              check={check}
              busy={busy}
            />
          </div>
          <div
            ref={lowerBar}
            className="sticky bottom-0 z-10 flex shrink-0 flex-wrap items-center gap-2 border-t border-line bg-card px-3 py-2.5 lg:static"
          >
            <Button className="btn btn-ghost btn-sm" onClick={undo} off={!work.past.length} title="Ctrl+Z">
              <Undo2 size={16} aria-hidden="true" />
              <span className="hidden sm:inline">{t("studio.undo")}</span>
              <span className="sr-only sm:hidden">{t("studio.undo")}</span>
            </Button>
            <Button className="btn btn-ghost btn-sm" onClick={redo} off={!work.future.length} title="Ctrl+Shift+Z">
              <Redo2 size={16} aria-hidden="true" />
              <span className="hidden sm:inline">{t("studio.redo")}</span>
              <span className="sr-only sm:hidden">{t("studio.redo")}</span>
            </Button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
              <RotateCcw size={16} aria-hidden="true" />
              <span className="hidden sm:inline">{t("studio.reset")}</span>
              <span className="sr-only sm:hidden">{t("studio.reset")}</span>
            </button>
            <span className="hidden text-xs text-muted xl:inline">{t("studio.draftKept")}</span>
            <Button className="btn btn-env ms-auto" onClick={() => void check(work.now)} busy={busy} title="Ctrl+Enter">
              {busy ? t("studio.checking") : t("studio.check")}
            </Button>
          </div>
        </section>

        {/* --------------------------------------------------------------- coach */}
        <aside
          className="min-h-0 overflow-y-auto border-t border-line bg-card lg:border-s lg:border-t-0"
          aria-label={t("studio.coach")}
        >
          <div className="space-y-6 p-5">
            <div>
              {onModel ? (
                <Link href={`${bookHref}#${model.family}`} className="eyebrow link-name">
                  {t("studio.book.title")}
                </Link>
              ) : (
                <p className="eyebrow">{project ? t("studio.project") : t("studio.brief")}</p>
              )}
              <h2 ref={brief} tabIndex={-1} className="mt-2 text-xl">
                {project ? project.title : <Said language={challenge.given?.language}>{title(challenge)}</Said>}
              </h2>
              <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted">
                <span>{tx(`difficulty.${project?.difficulty ?? challenge.level}`, challenge.level)}</span>
                {(project?.minutes ?? challenge.minutes) ? (
                  <span>{t("unit.min", { n: (project?.minutes ?? challenge.minutes)! })}</span>
                ) : null}
                {session?.passed ? (
                  <span>{t("studio.passedBefore")}</span>
                ) : session?.attempts ? (
                  <span>{t("studio.best", { n: Math.round(session.best_score) })}</span>
                ) : null}
              </p>
              <p className="mt-3 text-ui">{project ? project.brief : story}</p>
              {lesson && !project && (
                <Link href={lesson.href} className="link mt-3 gap-1.5 text-sm text-envtext">
                  <BookOpen size={15} aria-hidden="true" />
                  {lesson.title}
                </Link>
              )}
            </div>

            {challenge.given && challenge.gesture && <GivenBy given={challenge.given} asked={challenge.gesture} />}

            {onModel && (
              <div>
                <ModelPlate model={model} />
                <div className="mt-4 flex items-center justify-between gap-4 text-sm">
                  {neighbours?.previous ? (
                    <Link
                      href={`${path}?challenge=${neighbours.previous.id}`}
                      aria-label={t("studio.book.previous", { title: neighbours.previous.title })}
                      className="link-name inline-flex min-h-6 items-center gap-1.5"
                    >
                      <ArrowLeft size={15} aria-hidden="true" className="rtl:rotate-180" />
                      {neighbours.previous.title}
                    </Link>
                  ) : (
                    <span />
                  )}
                  {neighbours?.next && (
                    <Link
                      href={`${path}?challenge=${neighbours.next.id}`}
                      aria-label={t("studio.book.next", { title: neighbours.next.title })}
                      className="link-name inline-flex min-h-6 items-center gap-1.5"
                    >
                      {neighbours.next.title}
                      <ArrowRight size={15} aria-hidden="true" className="rtl:rotate-180" />
                    </Link>
                  )}
                </div>
              </div>
            )}

            {project && (
              <div>
                <p className="eyebrow">{t("studio.projectSteps")}</p>
                <ol className="mt-3 space-y-3">
                  {project.steps.map((step, i) => {
                    const line = verdict?.criteria.find((c) => c.id === step.criterion);
                    const proved = Boolean(line?.ok);
                    return (
                      <li key={step.criterion + i} className="flex gap-3">
                        <StarMark state={proved ? "laid" : "pencil"} size={22} />
                        <span className="sr-only">{t(proved ? "studio.stepProved" : "studio.stepOpen")}:</span>
                        <span>
                          <span className="block text-sm font-semibold">{step.title}</span>
                          <span className="block text-sm text-muted">{step.body}</span>
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}

            {/* hints */}
            {(challenge.hints?.length ?? 0) > 0 && (
              <div>
                {challenge.hints!.slice(0, hints).map((hint, i) => (
                  <p key={i} id={`hint-${i + 1}`} tabIndex={-1} className="mb-2 flex gap-2.5 text-sm outline-none">
                    <Star size={11} className="mt-[0.35rem] shrink-0 text-env2" />
                    <span>
                      <span className="font-semibold">{t("studio.hintN", { n: i + 1 })}.</span> {hint}
                    </span>
                  </p>
                ))}
                {hints < challenge.hints!.length && (
                  <p className="flex flex-wrap items-center gap-x-3 text-sm">
                    <button
                      type="button"
                      className="link gap-1.5"
                      onClick={() => {
                        flushSync(() => change((w) => ({ ...w, hints: w.hints + 1 })));
                        // read out at once, and the way to the next one follows it
                        document.getElementById(`hint-${hints + 1}`)?.focus();
                      }}
                      aria-describedby="hint-cost"
                    >
                      <Lightbulb size={15} aria-hidden="true" />
                      {t("studio.hint")}
                    </button>
                    <span id="hint-cost" className="text-muted">
                      {t("studio.hintCost")}
                    </span>
                  </p>
                )}
              </div>
            )}

            {/* the coach */}
            <div aria-live="polite">
              <p className="eyebrow">{t("studio.coach")}</p>
              {!reading && <p className="mt-2 text-sm text-muted">{t("studio.coachIdle")}</p>}
              {reading && verdict && (
                <div className="mt-3 space-y-4">
                  {stale && (
                    <p className="flex items-start gap-2 border border-line p-2.5 text-xs text-muted">
                      <History size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
                      {t("studio.stale")}
                    </p>
                  )}
                  {(result || !project) && (
                    <div
                      className="flex items-center gap-3 p-3"
                      style={{
                        background: stale
                          ? "var(--raise)"
                          : verdict.passed
                            ? "color-mix(in srgb, var(--ok) 16%, transparent)"
                            : "color-mix(in srgb, var(--warn) 13%, transparent)",
                      }}
                    >
                      <span className="display text-3xl tabular-nums">{Math.round(verdict.score)}</span>
                      <span className="text-sm leading-snug">
                        <span className="block font-semibold">{reading.summary}</span>
                        {result && (
                          <span className="block text-xs text-muted">
                            {result.saved ? t("studio.saved") : t("studio.notSaved")}
                            {!result.saved && (
                              <>
                                {" "}
                                <Link href={door} className="link-text">
                                  {t("studio.signIn")}
                                </Link>
                              </>
                            )}
                          </span>
                        )}
                      </span>
                    </div>
                  )}
                  <div>
                    <p className="eyebrow">{t("studio.criteria")}</p>
                    <ul className="mt-2 space-y-2.5">
                      {verdict.criteria.map((c) => {
                        const tone = c.ok ? "var(--env-accent)" : "var(--warn)";
                        return (
                          <li key={c.id}>
                            <div className="flex items-baseline justify-between gap-2 text-sm">
                              <span className="flex items-center gap-1.5">
                                {c.ok ? (
                                  <Check size={14} aria-hidden="true" style={{ color: tone }} />
                                ) : (
                                  <X size={14} aria-hidden="true" style={{ color: tone }} />
                                )}
                                {reading.labels[c.id] ?? c.id}
                                {challenge.mustPass.includes(c.id) && (
                                  <span className="text-xs font-semibold text-muted">{t("studio.required")}</span>
                                )}
                              </span>
                              <span className="shrink-0 text-xs tabular-nums text-muted">
                                {Math.round(c.earned)} / {Math.round(c.weight)}
                              </span>
                            </div>
                            <div className="mt-1">
                              <Bar share={c.weight ? c.earned / c.weight : 0} tone={tone} />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                  {reading.findings.length > 0 && (
                    <div>
                      <p className="eyebrow">{t("studio.found")}</p>
                      <ul className="mt-2 space-y-3">
                        {reading.findings.map((f, i) => (
                          <li key={f.key + i} className="flex gap-2.5 text-sm">
                            <span className={cx("mt-[0.2rem] shrink-0", f.required ? "text-warn" : "text-env2")}>
                              <Sign tone={f.required ? "warn" : "info"} size={15} />
                            </span>
                            <div className="min-w-0">
                              <p>{f.text}</p>
                              {f.fix && (
                                <p className="mt-1 text-muted">
                                  <span className="font-semibold text-fg">{t("studio.how")}:</span> {f.fix}
                                </p>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {reading.learn && (
                    <div className="border border-line p-3">
                      <p className="eyebrow">{t("studio.learned")}</p>
                      <p className="mt-1 text-ui">{reading.learn}</p>
                      <p className="mt-2 text-xs text-muted">{t("studio.notProof")}</p>
                    </div>
                  )}
                  {result?.passed && next && !project && (
                    <button
                      type="button"
                      className="btn w-full justify-center"
                      onClick={() => {
                        open(next.id);
                        brief.current?.focus(); // this button goes with the exercise it praised
                      }}
                    >
                      {t("studio.nextExercise")}: {title(next)}
                      <ArrowRight size={16} aria-hidden="true" className="rtl:rotate-180" />
                    </button>
                  )}
                  {result?.passed && onModel && neighbours?.next && (
                    <Link href={`${path}?challenge=${neighbours.next.id}`} className="btn w-full justify-center">
                      {t("studio.book.next", { title: neighbours.next.title })}
                      <ArrowRight size={16} aria-hidden="true" className="rtl:rotate-180" />
                    </Link>
                  )}
                  {reading.lesson && !verdict.passed && (
                    <Link
                      href={reading.lesson.href}
                      className="flex items-center gap-2 border border-line p-3 text-sm hover:border-fg"
                    >
                      <BookOpen size={16} aria-hidden="true" className="shrink-0 text-envtext" />
                      <span>
                        <span className="block text-xs text-muted">{t("studio.taughtIn")}</span>
                        <span className="font-semibold">{reading.lesson.title}</span>
                      </span>
                    </Link>
                  )}
                </div>
              )}
            </div>

            {/* keep it */}
            {canKeep && (
              <div className="border-t border-line pt-5">
                <p className="eyebrow">{t("studio.keep")}</p>
                <p className="mt-2 text-sm text-muted">{t("studio.keepBody")}</p>
                {!user ? (
                  <Link href={door} className="btn btn-sm mt-3">
                    {t("studio.signIn")}
                  </Link>
                ) : keeping.done ? (
                  <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-envtext">
                    <Check size={15} aria-hidden="true" />
                    {t("studio.kept")}{" "}
                    <Link ref={keptLink} href="/dashboard#projects" className="link-text">
                      {t("nav.dashboard")}
                    </Link>
                  </p>
                ) : (
                  <form
                    className="mt-3 space-y-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void keep();
                    }}
                  >
                    <div>
                      <label className="label" htmlFor="piece-title">
                        {t("studio.pieceTitle")}
                      </label>
                      <input
                        id="piece-title"
                        className="field"
                        maxLength={120}
                        value={keeping.title}
                        placeholder={project?.title ?? title(challenge)}
                        onChange={(e) => setKeeping({ ...keeping, title: e.target.value })}
                      />
                    </div>
                    <label className="flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={keeping.isPublic}
                        onChange={(e) => setKeeping({ ...keeping, isPublic: e.target.checked })}
                      />
                      {t("studio.public")}
                    </label>
                    <Button type="submit" className="btn btn-sm" busy={keeping.busy}>
                      {t("studio.keep")}
                    </Button>
                  </form>
                )}
              </div>
            )}

            {(shop.challenge_skills[id]?.length ?? 0) > 0 && (
              <div className="border-t border-line pt-5">
                <p className="eyebrow">{t("studio.skills")}</p>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {shop.challenge_skills[id].map((s) => (
                    <li key={s} className="chip">
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="border-t border-line pt-5 text-xs text-muted">
              <span className="font-semibold text-fg">{t("studio.cannot")}.</span>{" "}
              {challenge.limitation ?? (challenge.gesture ? shop.definition.gesture_limitation : shop.limitation)}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );

  return shop.craft ? <EnvScope env={shop.craft.environment}>{body}</EnvScope> : body;
}

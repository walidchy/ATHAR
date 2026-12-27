import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Star, STAR_POINTS } from "@/components/Logo";
import { Pattern } from "@/components/Pattern";
import { Sign, type Tone } from "@/components/Sign";
import { cx } from "@/lib/format";
import type { Environment, Level } from "@/lib/types";

/** Colours of the four levels. Checked for colour-blind separation on both themes; see globals.css. */
export const GLAZE: Record<Level, string> = {
  named: "var(--level-named)",
  sourced: "var(--level-sourced)",
  recorded: "var(--level-recorded)",
  taught: "var(--level-taught)",
};

/**
 * The star of a level. A craft nobody has recorded is an empty outline: the difference is a shape,
 * so it does not depend on telling colours apart.
 */
export function LevelStar({
  level,
  size = 14,
  ring,
  onDark = false,
  className,
  style,
}: {
  level: Level;
  size?: number;
  ring?: string;
  onDark?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const hollow = level === "named";
  return (
    <svg
      width={size}
      height={size}
      viewBox="-6 -6 60 60"
      aria-hidden="true"
      className={cx("inline-block shrink-0", className)}
      style={style}
    >
      {ring && <polygon points={STAR_POINTS} fill={ring} stroke={ring} strokeWidth="11" strokeLinejoin="round" />}
      {hollow ? (
        // drawn smaller, so that with its outline it is the same tile as the others
        <polygon
          points={STAR_POINTS}
          transform="translate(24 24) scale(.83) translate(-24 -24)"
          fill="none"
          stroke={onDark ? "var(--level-named-on-dark)" : "var(--level-named)"}
          strokeWidth="6.5"
        />
      ) : (
        <polygon points={STAR_POINTS} fill={GLAZE[level]} />
      )}
    </svg>
  );
}

/** A craft's place on the wall: raw clay until someone records it. */
export function LevelMark({
  level,
  label,
  size = 14,
  onDark = false,
}: {
  level: Level;
  label: string;
  size?: number;
  onDark?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
      <LevelStar level={level} size={size} onDark={onDark} />
      {label}
    </span>
  );
}

/** Everything inside takes the colours of one craft's workshop. */
export function EnvScope({
  env,
  className,
  style,
  children,
  as: Tag = "div",
}: {
  env: Environment;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
  as?: "div" | "section" | "article" | "main";
}) {
  return (
    <Tag className={cx("env", className)} style={{ ...envVars(env), ...style }}>
      {children}
    </Tag>
  );
}

/** The colours of one craft's workshop, for an element that carries the `env` class itself. */
export const envVars = (env: Environment): CSSProperties =>
  ({
    "--env-accent": env.accent,
    "--env-accent2": env.accent2,
    "--env-surface-light": env.surface,
    "--env-deep": env.deep,
    "--env-ink": env.ink,
  }) as CSSProperties;

/** The dark face of a workshop: its deep colour with its surface drawn on it. */
export function EnvPanel({
  env,
  className,
  children,
  strength = 0.2,
  scale = 1,
}: {
  env: Environment;
  className?: string;
  children: ReactNode;
  strength?: number;
  scale?: number;
}) {
  return (
    // clipped, not hidden: what is sticky inside still follows the window
    <div className={cx("relative isolate overflow-clip text-ivory", className)} style={{ background: env.deep }}>
      <div className="pointer-events-none absolute inset-0 -z-10" style={{ color: env.accent2, opacity: strength }}>
        <Pattern id={env.pattern} scale={scale} />
      </div>
      <div
        className="pointer-events-none absolute inset-0 -z-10 rtl:-scale-x-100"
        style={{ background: `linear-gradient(100deg, ${env.deep} 18%, transparent 72%)` }}
      />
      {children}
    </div>
  );
}

/** The light face of a workshop, whatever the theme around it: the one thing to do now stands on it. */
export function EnvCard({ env, className, children }: { env: Environment; className?: string; children: ReactNode }) {
  return (
    <div
      className={cx("cut cut-lg p-6", className)}
      style={{ ...envVars(env), background: env.surface, color: env.ink }}
    >
      {children}
    </div>
  );
}

/** A share of a whole, drawn. The figure itself is always written or said beside it. */
export function Bar({ share, tone = "var(--env-accent)" }: { share: number; tone?: string }) {
  return (
    <div className="h-1.5 w-full" style={{ background: `color-mix(in srgb, ${tone} 22%, transparent)` }}>
      <div
        className="h-full transition-[width] duration-(--motion-panel) ease-out"
        style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%`, background: tone }}
      />
    </div>
  );
}

export function Meter({ value, label, className }: { value: number; label?: string; className?: string }) {
  const percent = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      className={className}
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <Bar share={percent / 100} />
    </div>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <span role="status" className="inline-flex items-center gap-2 text-sm text-muted">
      <Star size={16} className="animate-spin text-env [animation-duration:1.6s]" />
      {label}
    </span>
  );
}

export function Notice({
  tone = "info",
  title,
  children,
  action,
}: {
  tone?: Tone;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={cx("notice", tone !== "info" && `notice-${tone}`)} role={tone === "warn" ? "alert" : "note"}>
      <Sign tone={tone} className="notice-sign" />
      <div className="flex min-w-0 flex-1 flex-wrap items-start gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-60">
          {title && <p className="font-semibold">{title}</p>}
          {children && <div className="text-ui">{children}</div>}
        </div>
        {action}
      </div>
    </div>
  );
}

export function Empty({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 border border-dashed border-line px-6 py-12 text-center">
      <Star size={30} className="text-line" />
      <p className="display text-xl">{title}</p>
      {body && <p className="max-w-md text-muted">{body}</p>}
      {action}
    </div>
  );
}

/** The way back up. `label` names the trail for a screen reader, in the reader's language. */
export function Crumbs({
  label,
  items,
  onDark = false,
}: {
  label: string;
  items: { href?: string; label: string }[];
  onDark?: boolean;
}) {
  return (
    <nav aria-label={label} className={cx("text-sm", onDark ? "text-ivory/80" : "text-muted")}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((item, i) => (
          // on a phone the title stands right under the trail: the page's own name is then only read out
          <li key={i} className={cx("flex items-center gap-2", !item.href && "max-sm:sr-only")}>
            {i > 0 && <span aria-hidden="true">/</span>}
            {item.href ? (
              <Link href={item.href} className="link-name inline-flex min-h-6 items-center">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className={onDark ? "text-ivory" : "text-fg"}>
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("skeleton", className)} aria-hidden="true" />;
}

/**
 * A table too wide for a phone scrolls sideways inside its own box. The box carries the table's
 * name and takes the keyboard, so that it can be scrolled without a pointer.
 */
export function WideTable({
  labelledBy,
  className,
  children,
}: {
  labelledBy: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div role="region" aria-labelledby={labelledBy} tabIndex={0} className={cx("overflow-x-auto", className)}>
      {children}
    </div>
  );
}

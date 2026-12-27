"use client";

import Link from "next/link";
import { useRef, useState, type CSSProperties } from "react";
import { STAR_POINTS } from "@/components/Logo";
import { useT } from "@/i18n/client";

/** The places left open for the visitor, counted from the top. */
const OPEN = [1, 4, 6];

type Point = [number, number];
const corner = (i: number): Point => {
  const reach = i % 2 === 0 ? 21 : 21 * 0.76536686;
  const angle = (i * Math.PI) / 8 - Math.PI / 2;
  return [24 + reach * Math.cos(angle), 24 + reach * Math.sin(angle)];
};
const ALMONDS = Array.from({ length: 8 }, (_, i) => {
  const tip = corner(2 * i);
  const notch = corner(2 * i + 1);
  const next = corner((2 * i + 2) % 16);
  const outer: Point = [tip[0] + next[0] - notch[0], tip[1] + next[1] - notch[1]];
  const middle: Point = [(tip[0] + next[0]) / 2, (tip[1] + next[1]) / 2];
  return { middle, points: [tip, outer, next, notch].map((p) => p.map((v) => v.toFixed(2)).join(",")).join(" ") };
});

/** The first exercise of the Zellige studio, three pieces before its end. */
export function RingToClose() {
  const { t } = useT();
  const [placed, setPlaced] = useState<number[]>([]);
  const left = OPEN.length - placed.length;
  const places = useRef(new Map<number, HTMLButtonElement>());
  const onward = useRef<HTMLAnchorElement>(null);

  const place = (i: number) => {
    // the button goes away with the gap it filled: the keyboard moves on to the next gap, then to the studio
    const next = OPEN.find((open) => open !== i && !placed.includes(open));
    (next === undefined ? onward.current : places.current.get(next))?.focus({ preventScroll: true });
    setPlaced([...placed, i]);
  };

  return (
    <div>
      <div className="relative mx-auto aspect-square w-full max-w-72" dir="ltr">
        <svg viewBox="-1 -1 50 50" className="block h-full w-full" aria-hidden="true">
          <polygon points={STAR_POINTS} fill="var(--color-cobalt)" stroke="var(--color-ivory)" strokeWidth="0.5" />
          {ALMONDS.map(({ points, middle }, i) => {
            const open = OPEN.includes(i) && !placed.includes(i);
            return open ? (
              <polygon
                key={`open-${i}`}
                points={points}
                fill="none"
                stroke="var(--color-ivory)"
                strokeWidth="0.6"
                strokeDasharray="1.6 1.3"
              />
            ) : (
              <polygon
                key={i}
                points={points}
                fill="var(--color-saffron)"
                stroke="var(--color-ivory)"
                strokeWidth="0.5"
                className={OPEN.includes(i) ? "settle" : undefined}
                style={{ "--from-x": `${(middle[0] - 24) / 4}px`, "--from-y": `${(middle[1] - 24) / 4}px` } as CSSProperties} // prettier-ignore
              />
            );
          })}
        </svg>
        {OPEN.filter((i) => !placed.includes(i)).map((i) => (
          <button
            key={i}
            ref={(button) => {
              if (button) places.current.set(i, button);
              else places.current.delete(i);
            }}
            type="button"
            aria-label={t("landing.bench.place", { n: i + 1 })}
            className="absolute h-1/5 w-1/5 -translate-x-1/2 -translate-y-1/2 cursor-pointer"
            style={{
              left: `${(ALMONDS[i].middle[0] + 1) * 2}%`,
              top: `${(ALMONDS[i].middle[1] + 1) * 2}%`,
            }}
            onClick={() => place(i)}
          />
        ))}
      </div>
      <p className="mx-auto mt-4 min-h-[4.5em] max-w-[34ch] text-center" aria-live="polite">
        {left === OPEN.length
          ? t("landing.bench.body")
          : left > 0
            ? t("landing.bench.left", { n: left })
            : t("landing.bench.closed")}
      </p>
      <p className="text-center">
        <Link ref={onward} href="/workshops/zellige?challenge=almond-ring" className="btn btn-gold">
          {t("landing.bench.cta")}
        </Link>
      </p>
    </div>
  );
}

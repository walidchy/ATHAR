import { STAR_POINTS } from "@/components/Logo";
import { cx } from "@/lib/format";

/** The star of the wall that stands on a picture to say it plays. */
export function PlayStar({ small = false }: { small?: boolean }) {
  return (
    <svg viewBox="-3 -3 54 54" aria-hidden="true" className={cx("film-star", small && "film-star-sm")}>
      <polygon points={STAR_POINTS} />
      <path d="M20.4 17 32.4 24 20.4 31Z" />
    </svg>
  );
}

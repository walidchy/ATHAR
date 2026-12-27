import { DISPLAY } from "./theme";

/** The name in its two scripts, set on one line as in the header of the application. */
export function Wordmark({ size, ink, soft }: { size: number; ink: string; soft: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "baseline",
        gap: size * 0.32,
        font: `700 ${size}px/1 ${DISPLAY}`,
        color: ink,
      }}
    >
      <span>ATHAR</span>
      <span lang="ar" dir="rtl" style={{ color: soft }}>
        أثر
      </span>
    </div>
  );
}

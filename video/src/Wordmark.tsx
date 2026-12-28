import { useMirrored } from "./language";
import { DISPLAY } from "./theme";

/** The name in its two scripts, on one line as in the header of the application. The script of the film comes first. */
export function Wordmark({ size, ink, soft }: { size: number; ink: string; soft: string }) {
  const arabicFirst = useMirrored();
  const names = [
    <span key="latin" lang="en" dir="ltr">
      ATHAR
    </span>,
    <span key="arabic" lang="ar" dir="rtl">
      أثر
    </span>,
  ];
  const [first, second] = arabicFirst ? names.reverse() : names;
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
      {first}
      <span style={{ color: soft }}>{second}</span>
    </div>
  );
}

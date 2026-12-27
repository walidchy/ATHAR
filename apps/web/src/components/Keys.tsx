import type { Key } from "@/i18n/messages";
import { MORE, type KeyRow } from "@/lib/keys";

/** A list of keys and what each does. A key keeps its name and reads left to right in every language. */
export function Keys({ rows, t }: { rows: readonly KeyRow[]; t: (key: Key) => string }) {
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-1.5">
      {rows.map(([keys, does]) => (
        <div key={does} className="contents">
          <dt className="flex flex-wrap gap-1.5" dir="ltr">
            {keys.map((key) =>
              key === MORE ? (
                <span key={key}>{MORE}</span>
              ) : (
                <kbd
                  key={key}
                  className="border border-line bg-card px-1.5 py-0.5 font-sans text-xs font-medium text-fg"
                >
                  {key}
                </kbd>
              ),
            )}
          </dt>
          <dd className="text-muted">{t(does)}</dd>
        </div>
      ))}
    </dl>
  );
}

import { Keys } from "@/components/Keys";
import { useT } from "@/i18n/client";
import type { KeyRow } from "@/lib/keys";

/** The keys of a bench, folded away under its controls. */
export function BenchKeys({ rows }: { rows: readonly KeyRow[] }) {
  const { t } = useT();
  return (
    <details className="fold">
      <summary className="text-fg">{t("keys.title")}</summary>
      <div className="mt-2 space-y-2">
        <Keys rows={rows} t={t} />
        <p>{t("keys.scope")}</p>
      </div>
    </details>
  );
}

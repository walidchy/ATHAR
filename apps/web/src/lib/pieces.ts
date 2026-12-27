import { loomRef, type LoomRef } from "@/lib/kept";
import { serverApi } from "@/lib/server";
import type { KeptPiece } from "@/lib/space";
import type { CraftCard, Environment } from "@/lib/types";

/** What it takes to draw kept pieces: the yarns of each loom, and the colours of each craft. */
export interface PieceLooks {
  looms: Record<string, LoomRef>;
  crafts: Record<string, Environment>;
}

const MOST_LOOMS = 6;

/** A cloth is drawn with the yarns of its own loom, so each loom a piece was kept on is read once. */
export async function looksOf(pieces: readonly KeptPiece[], crafts: readonly CraftCard[]): Promise<PieceLooks> {
  const slugs = [...new Set(pieces.filter((piece) => piece.kind === "loom").map((piece) => piece.workshop))];
  const looms: PieceLooks["looms"] = {};
  await Promise.all(
    slugs.slice(0, MOST_LOOMS).map(async (slug) => {
      const bench = await serverApi<{ definition: unknown }>(`/workshops/${encodeURIComponent(slug)}`);
      const ref = loomRef(bench?.definition);
      if (ref) looms[slug] = ref;
    }),
  );
  const used = new Set(pieces.map((piece) => piece.craft_slug));
  return {
    looms,
    crafts: Object.fromEntries(
      crafts.filter((craft) => used.has(craft.slug)).map((craft) => [craft.slug, craft.environment]),
    ),
  };
}

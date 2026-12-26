import { clothOf, panelOf, type LoomRef } from "@/lib/kept";
import { WARP } from "@/lib/loom";
import type { KeptPiece } from "@/lib/space";

const JOINT = "#2B2219";
const PLASTER = "#F5EFE4";

/**
 * A kept piece as a small drawing: a zellige panel or a cloth. It is drawn from the work itself,
 * through `panelOf` and `clothOf`, which let through nothing ATHAR does not define.
 * A bench with no drawing yet (the joinery, a recording's bench) gets none: the page says so in words.
 */
export function PieceThumb({
  piece,
  looms,
  label,
  className,
}: {
  piece: Pick<KeptPiece, "kind" | "workshop" | "challenge_id" | "state">;
  looms: Record<string, LoomRef>;
  label: string;
  className?: string;
}) {
  const panel = piece.kind === "zellige" ? panelOf(piece.state) : null;
  if (panel) {
    return (
      <svg
        viewBox={panel.box.join(" ")}
        role="img"
        aria-label={label}
        className={className}
        style={{ background: PLASTER }}
        preserveAspectRatio="xMidYMid meet"
      >
        <g stroke={JOINT} strokeWidth="0.035" strokeLinejoin="round">
          {panel.tiles.map((tile, i) => (
            <polygon key={i} points={tile.points} fill={tile.fill} />
          ))}
        </g>
      </svg>
    );
  }
  const cloth = piece.kind === "loom" ? clothOf(piece.state, piece.challenge_id, looms[piece.workshop]) : null;
  if (cloth) {
    return (
      <svg
        viewBox={`0 0 ${cloth.threads} ${cloth.rows.length}`}
        role="img"
        aria-label={label}
        className={className}
        style={{ background: PLASTER }}
        preserveAspectRatio="xMidYMid slice"
      >
        {cloth.rows.map((row, r) =>
          row.up.map((up, c) =>
            up ? (
              <rect key={`${r}:${c}`} x={c + 0.14} y={r - 0.02} width={0.72} height={1.04} fill={WARP} />
            ) : (
              <rect key={`${r}:${c}`} x={c - 0.02} y={r + 0.14} width={1.04} height={0.72} fill={row.colour} />
            ),
          ),
        )}
      </svg>
    );
  }
  return null;
}

/** Whether a piece has a drawing at all: the page lays the row out differently when it has none. */
export const hasThumb = (
  piece: Pick<KeptPiece, "kind" | "workshop" | "challenge_id" | "state">,
  looms: Record<string, LoomRef>,
): boolean =>
  piece.kind === "zellige"
    ? panelOf(piece.state) !== null
    : piece.kind === "loom"
      ? clothOf(piece.state, piece.challenge_id, looms[piece.workshop]) !== null
      : false;

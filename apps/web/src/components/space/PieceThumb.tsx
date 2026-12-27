import { BenchDrawing } from "@/components/BenchDrawing";
import { clothOf, panelOf } from "@/lib/kept";
import { HOUSE } from "@/lib/learn";
import { WARP } from "@/lib/loom";
import type { PieceLooks } from "@/lib/pieces";
import type { KeptPiece } from "@/lib/space";

const JOINT = "#2B2219";
const PLASTER = "#F5EFE4";

type Drawable = Pick<KeptPiece, "kind" | "craft_slug" | "workshop" | "challenge_id" | "state">;

/**
 * A kept piece as a small drawing: a zellige panel or a cloth. It is drawn from the work itself,
 * through `panelOf` and `clothOf`, which let through nothing ATHAR does not define.
 * For the other pieces (the joinery, a recording's bench) the bench is drawn instead: the page says so in words.
 */
export function PieceThumb({
  piece,
  looks,
  label,
  className,
}: {
  piece: Drawable;
  looks: PieceLooks;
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
  const cloth = piece.kind === "loom" ? clothOf(piece.state, piece.challenge_id, looks.looms[piece.workshop]) : null;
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
  const env = looks.crafts[piece.craft_slug ?? ""] ?? HOUSE;
  return (
    <div className={className} style={{ background: env.deep }}>
      {piece.kind && <BenchDrawing kind={piece.kind} env={env} className="h-full w-full p-[17%]" />}
    </div>
  );
}

/** Whether the drawing is of the piece itself, and not of the bench it was made on. */
export const isDrawn = (piece: Drawable, looks: PieceLooks): boolean =>
  piece.kind === "zellige"
    ? panelOf(piece.state) !== null
    : piece.kind === "loom"
      ? clothOf(piece.state, piece.challenge_id, looks.looms[piece.workshop]) !== null
      : false;

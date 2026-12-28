import { BenchDrawing } from "@/components/BenchDrawing";
import { WoodDrawing } from "@/components/WoodDrawing";
import { portrait } from "@/lib/joinery";
import { clothOf, panelOf } from "@/lib/kept";
import { HOUSE } from "@/lib/learn";
import { BED, clothLines, THREAD } from "@/lib/loom";
import type { PieceLooks } from "@/lib/pieces";
import type { KeptPiece } from "@/lib/space";

type Drawable = Pick<KeptPiece, "kind" | "craft_slug" | "workshop" | "state" | "given">;

/**
 * A kept piece as a small drawing. A panel and a cloth are drawn from the work itself, through `panelOf` and `clothOf`,
 * which let through nothing ATHAR does not define. A piece of joinery is drawn from the parts its engine put in place.
 * For the others (a measure at the joiner's bench, a recording's bench) the bench is drawn instead: the page says so in
 * words.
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
  const panel = piece.kind === "zellige" ? panelOf(piece.state, piece.given) : null;
  if (panel) {
    return (
      <svg
        viewBox={panel.box.join(" ")}
        role="img"
        aria-label={label}
        className={className}
        style={{ background: "var(--color-ivory)" }}
        preserveAspectRatio="xMidYMid meet"
      >
        <g stroke="var(--color-joint)" strokeWidth="0.035" strokeLinejoin="round">
          {panel.tiles.map((tile, i) => (
            <polygon key={i} points={tile.points} fill={tile.fill} />
          ))}
        </g>
      </svg>
    );
  }
  const cloth = piece.kind === "loom" ? clothOf(piece.state, piece.given, looks.looms[piece.workshop]) : null;
  if (cloth) {
    return (
      <svg
        viewBox={`0 0 ${cloth.warp.length} ${cloth.rows.length}`}
        role="img"
        aria-label={label}
        className={className}
        style={{ background: BED }}
        preserveAspectRatio="xMidYMid slice"
      >
        <g fill="none" strokeWidth={THREAD}>
          {clothLines(cloth.rows, cloth.weft, (thread) => cloth.warp[thread]).map(({ d, stroke }) => (
            <path key={stroke} d={d} stroke={stroke} />
          ))}
        </g>
      </svg>
    );
  }
  const parts = piece.kind === "woodworking" ? (piece.given?.parts ?? []) : [];
  if (parts.length > 0) {
    const { box, strokes } = portrait(parts);
    const [x, y, width, height] = box;
    const room = Math.max(width, height) * 0.08;
    return (
      <svg
        viewBox={[x - room, y - room, width + 2 * room, height + 2 * room].join(" ")}
        role="img"
        aria-label={label}
        className={className}
        style={{ background: "var(--color-ivory)" }}
        preserveAspectRatio="xMidYMid meet"
      >
        <WoodDrawing strokes={strokes} />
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
export function isDrawn(piece: Drawable, looks: PieceLooks): boolean {
  if (piece.kind === "zellige") return panelOf(piece.state, piece.given) !== null;
  if (piece.kind === "loom") return clothOf(piece.state, piece.given, looks.looms[piece.workshop]) !== null;
  return piece.kind === "woodworking" && Boolean(piece.given?.parts?.length);
}

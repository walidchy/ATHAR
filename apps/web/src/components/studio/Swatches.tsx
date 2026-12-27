/**
 * Colours to pick up at a bench, one of them in hand: the glazes of the zellige, the yarns of the loom.
 * They are the browser's own radio buttons, so the arrow keys go from one to the next in any language.
 */
export function Swatches({
  name,
  label,
  colours,
  value,
  onPick,
}: {
  name: string;
  label: string;
  colours: readonly { id: string; name: string; hex: string; title?: string }[];
  value: string;
  onPick: (id: string) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="eyebrow mb-2">{label}</legend>
      <div className="flex gap-1.5 lg:flex-wrap">
        {colours.map((colour) => (
          <input
            key={colour.id}
            type="radio"
            name={name}
            className="swatch"
            style={{ background: colour.hex }}
            aria-label={colour.name}
            title={colour.title ?? colour.name}
            checked={colour.id === value}
            // a click and not a change: the colour already in hand can still be given to the piece that is selected
            onClick={() => onPick(colour.id)}
            readOnly
          />
        ))}
      </div>
      <p className="mt-1.5 hidden text-xs text-muted lg:block" aria-hidden="true">
        {colours.find((colour) => colour.id === value)?.name}
      </p>
    </fieldset>
  );
}

/** Learning by doing: the last ring of a wheel is laid, measured, and turned over. */
import { Callout } from "../Callout";
import { Clip, type View } from "../Clip";
import { type Footage, mark } from "../footage";
import { useWords } from "../language";
import { Hear, Marks } from "../Sound";

export function Zellige({ footage }: { footage: Footage }) {
  const words = useWords().zellige;
  const shot = footage.wheel;
  const m = (name: string, nth = 0) => mark(shot, name, nth);
  const [closed, check, reveal] = [m("closed"), m("check"), m("reveal")];
  const cut = [
    [0, 10],
    // the first piece at the speed it was laid, the others a little faster
    [110, m("laid")],
    [226, closed],
    [253, check],
    [306, check + 58],
    [330, reveal + 22],
    [506, shot.frames - 1],
  ] as const;
  const views: View[] = [
    { at: 0, x: 640, y: 360, w: 1280 },
    { at: 46, x: 470, y: 318, w: 860, tall: { x: 440, y: 330, w: 800 } },
    { at: 96, x: 640, y: 345, w: 640, tall: { x: 620, y: 340, w: 560 }, ar: { x: 728, tall: { x: 708 } } },
    { at: 128, x: 560, y: 325, w: 760, tall: { x: 470, y: 335, w: 840 } },
    { at: 214, x: 540, y: 325, w: 780, tall: { x: 470, y: 335, w: 840 } },
    { at: 262, x: 900, y: 486, w: 760, tall: { x: 960, y: 440, w: 640 } },
    { at: 304, x: 930, y: 491, w: 700, tall: { x: 980, y: 450, w: 600 } },
    { at: 352, x: 606, y: 322, w: 800, tall: { x: 606, y: 335, w: 700 } },
    { at: 506, x: 596, y: 326, w: 660, tall: { x: 596, y: 326, w: 610 } },
  ];
  return (
    <>
      <Clip name="wheel" footage={footage} cut={cut} views={views} />
      <Marks shot={shot} cut={cut} name="laid" sounds={["clay-1", "clay-2", "clay-3", "clay-4"]} loud={0.8} />
      <Marks shot={shot} cut={cut} name="turn" sounds={["turn"]} loud={0.4} />
      <Hear at={266} what="pass" loud={0.5} />
      <Hear at={368} what="sheen" loud={0.42} />
      <Callout from={12} to={122}>
        {words.turn}
      </Callout>
      <Callout from={262} to={322}>
        {words.measured}
      </Callout>
      <Callout from={356} to={472}>
        {words.seen}
      </Callout>
    </>
  );
}

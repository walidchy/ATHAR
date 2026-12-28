/** A workshop in three dimensions: a stool goes together, is drawn apart, counted and checked. */
import { Sequence } from "remotion";
import { Callout } from "../Callout";
import { Clip, type View } from "../Clip";
import { type Footage, mark } from "../footage";
import { useWords } from "../language";
import { OVERLAP } from "../Scene";
import { Hear, Marks } from "../Sound";

/** Where one view of the stool gives way to the next, on the beat. */
export const STOOL = { apart: 220, list: 320, check: 360 };

export function Stool({ footage }: { footage: Footage }) {
  const words = useWords().stool;
  const shot = footage.joinery;
  const m = (name: string, nth = 0) => mark(shot, name, nth);
  const build = [
    [0, 22],
    [66, m("laid")],
    [78, m("others")],
    [140, m("laid", 6)],
    [146, m("close")],
    [163, m("joined")],
    [176, m("joined") + 34],
    [200, m("laid", 7)],
    [STOOL.apart, m("laid", 7) + 26],
  ] as const;
  const looks: View[] = [
    { at: 0, x: 640, y: 360, w: 1280 },
    {
      at: 44,
      x: 430,
      y: 300,
      w: 880,
      tall: { x: 400, y: 300, w: 700 },
      ar: { x: 815, w: 920, tall: { x: 785, w: 820 } },
    },
    { at: 84, x: 480, y: 300, w: 900, tall: { x: 470, y: 330, w: 840 }, ar: { x: 740 } },
    { at: 136, x: 500, y: 305, w: 880, tall: { x: 490, y: 330, w: 820 }, ar: { x: 720 } },
    { at: 172, x: 540, y: 300, w: 700, tall: { x: 520, y: 310, w: 620 }, ar: { x: 650, tall: { x: 620 } } },
    { at: 220, x: 480, y: 270, w: 600, tall: { x: 470, y: 290, w: 480 }, ar: { x: 610, tall: { x: 540 } } },
  ];
  return (
    <>
      <Clip name="joinery" footage={footage} cut={build} views={looks} />
      <Marks shot={shot} cut={build} name="laid" sounds={["wood-1", "wood-2", "wood-3"]} loud={0.75} />
      <Hear at={166} what="joined" loud={0.95} />
      <Callout from={16} to={136}>
        {words.parts}
      </Callout>
      <Callout from={148} to={212}>
        {words.closed}
      </Callout>

      <Sequence from={STOOL.apart} durationInFrames={STOOL.list - STOOL.apart}>
        <Clip
          name="joinery"
          footage={footage}
          cut={[
            [0, m("apart")],
            [24, m("round")],
            [100, m("round") + 120],
          ]}
          views={[
            { at: 0, x: 600, y: 352, w: 1080, tall: { x: 610, y: 352, w: 760 } },
            { at: 100, x: 625, y: 352, w: 980, tall: { x: 625, y: 352, w: 700 } },
          ]}
        />
        <Hear at={0} what="wood-2" loud={0.7} />
        <Callout from={6} to={92}>
          {words.apart}
        </Callout>
      </Sequence>

      <Sequence from={STOOL.list} durationInFrames={STOOL.check - STOOL.list}>
        <Clip
          name="joinery"
          footage={footage}
          cut={[
            [0, m("list") + 14],
            [40, m("list") + 54],
          ]}
          views={[
            { at: 0, x: 704, y: 272, w: 760, tall: { x: 704, y: 280, w: 560 } },
            { at: 40, x: 704, y: 268, w: 720, tall: { x: 704, y: 276, w: 535 } },
          ]}
          pointer={false}
        />
        <Callout from={3} to={38}>
          {words.list}
        </Callout>
      </Sequence>

      <Sequence from={STOOL.check} durationInFrames={40 + OVERLAP}>
        <Clip
          name="joinery"
          footage={footage}
          cut={[
            [0, m("check") - 4],
            [66, m("check") + 62],
          ]}
          views={[
            { at: 0, x: 780, y: 400, w: 1000, tall: { x: 900, y: 420, w: 740 } },
            {
              at: 66,
              x: 880,
              y: 440,
              w: 800,
              tall: { x: 980, y: 440, w: 600 },
              ar: { x: 470, y: 400, w: 940, tall: { x: 300 } },
            },
          ]}
        />
        <Hear at={10} what="pass" loud={0.5} />
      </Sequence>
    </>
  );
}

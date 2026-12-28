/** From a recording to a lesson, from a lesson to what it is tied to, and from a question to where it is answered. */
import type { ReactNode } from "react";
import { Sequence } from "remotion";
import { Callout } from "../Callout";
import { Clip } from "../Clip";
import { type Footage, mark } from "../footage";
import { useWords } from "../language";
import { OVERLAP } from "../Scene";
import { Hear, Marks } from "../Sound";

/** Where one part gives way to the next, on the beat. */
const AT = { lesson: 60, graph: 170, mentor: 250, wall: 400, end: 480 };

const Part = ({ from, to, children }: { from: number; to: number; children: ReactNode }) => (
  <Sequence from={from} durationInFrames={to - from}>
    {children}
  </Sequence>
);

export function Engine({ footage }: { footage: Footage }) {
  const words = useWords().engine;
  const { review, graph, mentor, wall } = footage;
  const lesson = [
    [0, 4],
    [24, 36],
    [38, mark(review, "questions") + 2],
    [52, mark(review, "questions") + 22],
    [63, mark(review, "tick") - 3],
    [77, mark(review, "tick", 3) + 2],
    [84, mark(review, "published")],
    [110, mark(review, "published") + 34],
  ] as const;
  const answer = [
    [0, mark(mentor, "type") - 6],
    [32, mark(mentor, "ask") - 24],
    [43, mark(mentor, "ask")],
    [68, mark(mentor, "answer") + 68],
    [150, mentor.frames - 2],
  ] as const;
  return (
    <>
      <Part from={0} to={AT.lesson}>
        <Clip
          name="recording"
          footage={footage}
          cut={[
            [0, 14],
            [60, 114],
          ]}
          views={[
            {
              at: 0,
              x: 560,
              y: 315,
              w: 1100,
              tall: { x: 480, y: 330, w: 960 },
              ar: { x: 640, w: 1260, tall: { x: 770, w: 960 } },
            },
            {
              at: 60,
              x: 510,
              y: 282,
              w: 990,
              tall: { x: 430, y: 310, w: 840 },
              ar: { x: 640, y: 310, w: 1220, tall: { x: 600, w: 860 } },
            },
          ]}
          pointer={false}
        />
        <Callout from={10} to={56} note={words.synthetic}>
          {words.speech}
        </Callout>
      </Part>

      <Part from={AT.lesson} to={AT.graph}>
        <Clip
          name="review"
          footage={footage}
          cut={lesson}
          views={[
            { at: 0, x: 780, y: 330, w: 1000, tall: { x: 842, y: 330, w: 800 } },
            { at: 30, x: 830, y: 330, w: 900, tall: { x: 822, y: 330, w: 760 } },
            { at: 83, x: 830, y: 330, w: 900, tall: { x: 822, y: 330, w: 760 } },
            // the page itself goes back to its top here, and the camera with it
            { at: 84, x: 640, y: 360, w: 1270, tall: { x: 430, y: 330, w: 860 } },
            { at: 110, x: 638, y: 350, w: 1240, tall: { x: 412, y: 320, w: 822 } },
          ]}
          pointer={false}
        />
        <Marks shot={review} cut={lesson} name="tick" sounds={["turn"]} loud={0.5} />
        <Hear at={84} what="published" loud={0.42} />
        <Callout from={4} to={56}>
          {words.draft}
        </Callout>
        <Callout from={59} to={108}>
          {words.published}
        </Callout>
      </Part>

      <Part from={AT.graph} to={AT.mentor}>
        <Clip
          name="graph"
          footage={footage}
          cut={[
            [0, 18],
            [80, graph.frames - 8],
          ]}
          views={[
            { at: 0, x: 640, y: 360, w: 1280, tall: { x: 350, y: 310, w: 700 } },
            { at: 34, x: 640, y: 338, w: 1256, tall: { x: 365, y: 310, w: 690 } },
            { at: 80, x: 642, y: 322, w: 1240, tall: { x: 900, y: 310, w: 690 } },
          ]}
        />
        <Callout from={6} to={76}>
          {words.graph}
        </Callout>
      </Part>

      <Part from={AT.mentor} to={AT.wall}>
        <Clip
          name="mentor"
          footage={footage}
          cut={answer}
          views={[
            { at: 0, x: 440, y: 420, w: 840, tall: { x: 330, y: 420, w: 620 } },
            { at: 43, x: 440, y: 430, w: 840, tall: { x: 330, y: 430, w: 620 } },
            { at: 72, x: 460, y: 253, w: 900, tall: { x: 340, y: 310, w: 640 } },
            { at: 150, x: 448, y: 246, w: 870, tall: { x: 330, y: 315, w: 615 } },
          ]}
        />
        <Callout from={6} to={58}>
          {words.ask}
        </Callout>
        <Callout from={70} to={146}>
          {words.answer}
        </Callout>
      </Part>

      <Part from={AT.wall} to={AT.end + OVERLAP}>
        <Clip
          name="wall"
          footage={footage}
          cut={[
            [0, 26],
            [106, wall.frames - 2],
          ]}
          views={[
            { at: 0, x: 626, y: 360, w: 1240, tall: { x: 430, y: 360, w: 860 } },
            { at: 30, x: 580, y: 330, w: 1140, tall: { x: 425, y: 340, w: 830 } },
            { at: 106, x: 512, y: 318, w: 1000, tall: { x: 420, y: 345, w: 790 } },
          ]}
        />
        <Callout from={6} to={90}>
          {words.wall}
        </Callout>
      </Part>
    </>
  );
}

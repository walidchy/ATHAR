/** The platform itself: its first page, then every craft it knows, on a map. */
import { Callout } from "../Callout";
import { Clip } from "../Clip";
import { type Footage, mark } from "../footage";
import { useWords } from "../language";

export function Home({ footage }: { footage: Footage }) {
  const zellige = mark(footage.home, "zellige");
  return (
    <Clip
      name="home"
      footage={footage}
      cut={[
        [0, 2],
        // the wall turns over at the speed it does in a browser
        [76, 82],
        [104, zellige + 4],
        [131, zellige + 32],
      ]}
      views={[
        { at: 0, x: 640, y: 360, w: 1280, tall: { x: 900, y: 360, w: 900 } },
        { at: 44, x: 640, y: 360, w: 1280, tall: { x: 900, y: 360, w: 880 } },
        { at: 96, x: 830, y: 290, w: 860, tall: { x: 850, y: 300, w: 640 } },
        { at: 131, x: 828, y: 280, w: 760, tall: { x: 840, y: 280, w: 580 } },
      ]}
    />
  );
}

export function Atlas({ footage }: { footage: Footage }) {
  const words = useWords();
  const fez = mark(footage.atlas, "fez");
  return (
    <>
      <Clip
        name="atlas"
        footage={footage}
        cut={[
          [0, 12],
          [34, 54],
          [58, fez + 2],
          [84, fez + 26],
          [136, footage.atlas.frames - 14],
        ]}
        views={[
          { at: 0, x: 640, y: 360, w: 1280, tall: { x: 400, y: 330, w: 800 } },
          { at: 30, x: 560, y: 340, w: 1120, tall: { x: 360, y: 330, w: 720 } },
          { at: 74, x: 360, y: 290, w: 720, tall: { x: 290, y: 300, w: 560 } },
          { at: 136, x: 330, y: 300, w: 660, tall: { x: 275, y: 305, w: 530 } },
        ]}
      />
      <Callout from={22} to={104}>
        {words.atlas}
      </Callout>
    </>
  );
}

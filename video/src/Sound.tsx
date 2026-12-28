/** The voice, the music that makes room for it, and the small sounds of what is seen. */
import { Audio, Sequence, staticFile } from "remotion";
import { LINES, PHRASES } from "./Captions";
import { type Shot } from "./footage";
import { type Language, useLanguage } from "./language";
import { mix, pace } from "./motion";
import { FPS } from "./theme";

export type Effect =
  | "air"
  | "clay-1"
  | "clay-2"
  | "clay-3"
  | "clay-4"
  | "fall"
  | "joined"
  | "pass"
  | "published"
  | "sheen"
  | "turn"
  | "wood-1"
  | "wood-2"
  | "wood-3";

/** One small sound, at a frame of the scene it is in. */
export const Hear = ({ at, what, loud = 1 }: { at: number; what: Effect; loud?: number }) => (
  <Sequence from={Math.round(at)} layout="none">
    <Audio src={staticFile(`sound/${what}.mp3`)} volume={loud} />
  </Sequence>
);

/** Every mark of a shot that is seen in this cut makes its sound, whichever the speed of the cut. */
export function Marks({
  shot,
  cut,
  name,
  sounds,
  loud = 1,
}: {
  shot: Shot;
  cut: readonly (readonly [number, number])[];
  name: string;
  sounds: readonly Effect[];
  loud?: number;
}) {
  const [first, last] = [cut[0], cut[cut.length - 1]];
  const heard = shot.marks
    .filter(([at, what]) => what === name && at > first[1] && at <= last[1])
    .map(([at]) => {
      let frame = first[0];
      while (frame < last[0] && pace(cut, frame) < at) frame++;
      return frame;
    });
  return heard.map((at, n) => <Hear key={at} at={at} what={sounds[n % sounds.length]} loud={loud} />);
}

/** The first and the last frame of each line, as it is heard. */
const spoken = (language: Language) =>
  LINES[language].map(({ id }) => {
    const said = PHRASES[language].filter((phrase) => phrase.line === id);
    return [said[0].words[0].from * FPS, said[said.length - 1].words.slice(-1)[0].to * FPS] as const;
  });
const SPOKEN = { ar: spoken("ar"), en: spoken("en") };

/** How far down the music is at a frame of the film: it steps back before a line and returns after it. */
const [FULL, BEHIND] = [0.66, 0.18];
export const musicAt = (language: Language, frame: number) => {
  const under = Math.max(
    ...SPOKEN[language].map(
      ([from, to]) =>
        Math.min(1, Math.max(0, (frame - from + 14) / 14)) * Math.min(1, Math.max(0, (to + 26 - frame) / 24)),
    ),
  );
  return mix(FULL, BEHIND, under * under * (3 - 2 * under));
};

export function Soundtrack() {
  const language = useLanguage();
  return (
    <>
      <Audio src={staticFile("sound/music.mp3")} volume={(frame) => musicAt(language, frame)} />
      {LINES[language].map(({ id, at }) => (
        <Sequence key={id} from={Math.round(at * FPS)} layout="none">
          <Audio src={staticFile(`sound/voice/${language}/${id}.mp3`)} />
        </Sequence>
      ))}
    </>
  );
}

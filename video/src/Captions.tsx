/** What the narrator says, written as it is said: most people see a film in a feed without its sound. */
import { useCurrentFrame } from "remotion";
import heard from "../public/sound/words.json";
import { captions } from "../sound/captions.mjs";
import script from "../sound/script.json";
import { useFormat } from "./format";
import { arrive } from "./motion";
import { Plate } from "./Plate";
import { FPS, TEXT } from "./theme";

export const PHRASES = captions(script.lines, heard);

/** The last line is written large by the scene that carries it. */
const ELSEWHERE = new Set(["6"]);

export function Captions() {
  const frame = useCurrentFrame();
  const { tall, height } = useFormat();
  const now = frame / FPS;
  const phrase = PHRASES.find(({ line, from, to }) => !ELSEWHERE.has(line) && now >= from && now < to);
  if (!phrase) return null;
  const come = arrive(now * FPS, phrase.from * FPS, 9);
  return (
    <div
      style={{
        position: "absolute",
        insetInline: tall ? 40 : 120,
        ...(tall ? { top: height - 226, height: 170 } : { bottom: 50 }),
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <div style={{ opacity: 0.4 + 0.6 * come, translate: `0 ${(1 - come) * 10}px` }}>
        <Plate
          corner={16}
          style={{
            padding: tall ? "18px 34px 20px" : "12px 32px 15px",
            font: `500 ${tall ? 54 : 52}px/1.24 ${TEXT}`,
            textAlign: "center",
            textWrap: "balance",
          }}
        >
          {phrase.words.map(({ word, from }, i) => (
            // a word lights up as it is said
            <span key={i} style={{ opacity: 0.5 + 0.5 * arrive(now * FPS, from * FPS - 2, 5) }}>
              {word}{" "}
            </span>
          ))}
        </Plate>
      </div>
    </div>
  );
}

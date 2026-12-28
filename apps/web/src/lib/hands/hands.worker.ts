import { HandLandmarker } from "@mediapipe/tasks-vision";
import { handOf } from "@/lib/hands/hand";
import type { Told } from "@/lib/hands/reader";
import { drawSkin } from "@/lib/hands/skin";

/**
 * Finds the hand in a picture, on a thread of its own so that the page stays free to draw. A picture comes in,
 * twenty-one points go out, and the picture is dropped. The engine and its model are files of this site.
 *
 * The engine is loaded with `importScripts`, because the bundler makes a classic worker of this file: hence the plain
 * build of the engine and not the one made for modules.
 */
const ENGINE = new URL("@mediapipe/tasks-vision/vision_wasm_internal.js", import.meta.url).href;
const WASM = new URL("@mediapipe/tasks-vision/vision_wasm_internal.wasm", import.meta.url).href;
const MODEL = new URL("./hand_landmarker.task", import.meta.url).href;

const tell = (told: Told) => self.postMessage(told);

/** A file, and how much of it has come. */
async function fetched(address: string, onPart: (part: number) => void): Promise<Uint8Array> {
  const answer = await fetch(address);
  if (!answer.ok || !answer.body) throw new Error(`${address}: ${answer.status}`);
  const size = Number(answer.headers.get("content-length"));
  const pieces: Uint8Array[] = [];
  let come = 0;
  for (const stream = answer.body.getReader(); ;) {
    const { done, value } = await stream.read();
    if (done) break;
    pieces.push(value);
    come += value.length;
    if (size) onPart(Math.min(1, come / size));
  }
  const whole = new Uint8Array(come);
  let at = 0;
  for (const piece of pieces) {
    whole.set(piece, at);
    at += piece.length;
  }
  return whole;
}

async function open(): Promise<HandLandmarker> {
  // The library would fetch the engine first and the model after it. Asked for together, the engine is waiting in the
  // browser's own store when its turn comes.
  let model = 0;
  let engine = 0;
  const progress = () => tell({ kind: "part", part: 0.7 * model + 0.3 * engine });
  const [bytes] = await Promise.all([
    fetched(MODEL, (part) => {
      model = part;
      progress();
    }),
    fetch(WASM)
      .then((answer) => answer.arrayBuffer())
      .then(() => {
        engine = 1;
        progress();
      }),
  ]);
  // A hand that strikes is only followed when there are many pictures a second, and the graphics card reads three times
  // as many as the processor. Some cards cannot, or see nonsense: then the processor does it, more slowly.
  const card = hasCard() ? await tried(bytes, "GPU") : null;
  if (card && card.ms < QUICK) return card.reader;
  const own = await tried(bytes, "CPU");
  if (!card && !own) throw new Error("the reader does not find a hand");
  const [best, other] = !own || (card && card.ms <= own.ms) ? [card, own] : [own, card];
  other?.reader.close();
  return best!.reader;
}

/** In milliseconds a picture: at this pace a blow is seen a dozen times on its way down and up. */
const QUICK = 80;

/** A graphics card, and not a program that plays its part: that one is slower than the processor by far. */
function hasCard(): boolean {
  const pen = new OffscreenCanvas(1, 1).getContext("webgl2");
  const known = pen?.getExtension("WEBGL_debug_renderer_info");
  return (
    Boolean(pen) &&
    !/swiftshader|llvmpipe|software|basic render/i.test(
      known ? String(pen!.getParameter(known.UNMASKED_RENDERER_WEBGL)) : "",
    )
  );
}

/**
 * Builds a reader and tries it on a drawn hand. The first picture is slow: the card has its programs to prepare.
 *
 * Each picture is read on its own. The library can also follow a hand from one picture to the next, which is quicker,
 * but it then loses a hand that strikes in one picture out of five, and is late when it finds it.
 */
async function tried(
  model: Uint8Array,
  delegate: "GPU" | "CPU",
): Promise<{ reader: HandLandmarker; ms: number } | null> {
  let reader: HandLandmarker | null = null;
  try {
    reader = await HandLandmarker.createFromOptions(
      { wasmLoaderPath: ENGINE, wasmBinaryPath: WASM },
      { baseOptions: { modelAssetBuffer: model, delegate }, runningMode: "IMAGE", numHands: 1 },
    );
    const board = new OffscreenCanvas(320, 240);
    drawSkin(board.getContext("2d")!, board.width, board.height, { x: 0.5, y: 0.5 });
    let ms = Infinity;
    for (let i = 0; i < 4; i++) {
      const began = performance.now();
      const palm = reader.detect(board).landmarks[0]?.[9];
      if (!palm || Math.abs(palm.x - 0.5) > 0.1 || Math.abs(palm.y - 0.45) > 0.1)
        throw new Error("not where it was drawn");
      ms = Math.min(ms, performance.now() - began);
    }
    return { reader, ms };
  } catch {
    reader?.close();
    return null;
  }
}

const opened = open();
opened.then(
  () => tell({ kind: "ready" }),
  (why: unknown) => tell({ kind: "failed", why: String(why) }),
);

self.onmessage = async ({ data: picture }: MessageEvent<ImageBitmap>) => {
  const reader = await opened;
  const ratio = picture.width / picture.height;
  try {
    const { landmarks, worldLandmarks } = reader.detect(picture);
    tell({ kind: "seen", hand: landmarks.length ? handOf(landmarks[0], worldLandmarks[0], ratio) : null });
  } catch (why) {
    tell({ kind: "failed", why: String(why) });
  } finally {
    picture.close();
  }
};

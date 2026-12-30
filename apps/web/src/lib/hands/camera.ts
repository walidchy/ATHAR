/** Why the hand cannot be followed, or why it is followed no longer. Each has its words under `studio.gesture.trouble`. */
export type Trouble =
  | "insecure" // the page came over an address a browser gives no camera to
  | "old" // the browser lacks something the reader needs
  | "graphics" // the browser's graphics are off
  | "blocked" // the learner, or the browser's settings, said no
  | "missing"
  | "busy" // another program holds it
  | "gone" // unplugged, or the permission was taken back
  | "reader" // the reader could not be fetched, or stopped
  | "hidden" // the page was left, and the camera does not stay on behind anybody's back
  | "idle";

export class CameraTrouble extends Error {
  constructor(readonly trouble: Trouble) {
    super(trouble);
  }
}

/** The smallest program that adds two vectors: the engine is built with them, and older browsers do not know them. */
const VECTORS = [
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11,
];

const NAMES: Record<string, Trouble> = {
  NotAllowedError: "blocked",
  SecurityError: "blocked",
  NotFoundError: "missing",
  OverconstrainedError: "missing",
  NotReadableError: "busy",
  AbortError: "busy",
};

/** What stands in the way here, known without asking for the camera or fetching the reader. */
export function unable(): Trouble | null {
  if (!window.isSecureContext) return "insecure";
  const able =
    typeof navigator.mediaDevices?.getUserMedia === "function" &&
    typeof OffscreenCanvas === "function" &&
    typeof WebAssembly === "object" &&
    WebAssembly.validate(new Uint8Array(VECTORS));
  if (!able) return "old";
  // the reader lays each picture out with the browser's graphics, even when the processor does the reading
  return new OffscreenCanvas(1, 1).getContext("webgl2") ? null : "graphics";
}

/** Asks for the camera. The browser asks the learner; nothing is seen before the answer. */
export async function openCamera(): Promise<MediaStream> {
  const trouble = unable();
  if (trouble) throw new CameraTrouble(trouble);
  try {
    // small pictures are enough: the reader looks at the hand in a square of 224 pixels
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
    });
  } catch (error) {
    throw new CameraTrouble(NAMES[error instanceof Error ? error.name : ""] ?? "missing");
  }
}

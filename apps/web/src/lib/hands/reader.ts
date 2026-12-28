import type { Hand } from "@/lib/hands/hand";

/** What has to be fetched the first time a hand is read: the engine and its model. The browser keeps them. */
export const READER_MB = 11;

/** What the worker answers. It is given pictures, and nothing else. */
export type Told =
  | { kind: "part"; part: number }
  | { kind: "ready" }
  | { kind: "seen"; hand: Hand | null }
  | { kind: "failed"; why: string };

export interface HandReader {
  /** The hand in a picture, or null. One picture at a time: the next is given once this one is answered. */
  look: (picture: ImageBitmap) => Promise<Hand | null>;
  close: () => void;
}

/** Starts the reader. `onPart` hears how much of it has been fetched, from 0 to 1. */
export function openReader(onPart: (part: number) => void, signal: AbortSignal): Promise<HandReader> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./hands.worker.ts", import.meta.url), { type: "module" });
    let waiting: { answer: (hand: Hand | null) => void; refuse: (why: Error) => void } | null = null;
    const close = () => {
      worker.terminate();
      waiting = null;
    };
    const fail = (why: string) => {
      const error = new Error(why);
      waiting?.refuse(error);
      close();
      reject(error); // does nothing once the reader has been handed over
    };
    signal.addEventListener("abort", () => fail("closed"), { once: true });
    worker.onerror = (event) => fail(event.message || "the reader could not start");
    worker.onmessage = ({ data }: MessageEvent<Told>) => {
      if (data.kind === "part") onPart(data.part);
      else if (data.kind === "failed") fail(data.why);
      else if (data.kind === "seen") {
        waiting?.answer(data.hand);
        waiting = null;
      } else
        resolve({
          look: (picture) =>
            new Promise((answer, refuse) => {
              waiting = { answer, refuse };
              worker.postMessage(picture, [picture]); // handed over, not copied
            }),
          close,
        });
    };
  });
}

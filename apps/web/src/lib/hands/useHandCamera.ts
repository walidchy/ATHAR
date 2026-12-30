"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { CameraTrouble, openCamera, unable, type Trouble } from "@/lib/hands/camera";
import type { Hand } from "@/lib/hands/hand";
import { openReader, type HandReader } from "@/lib/hands/reader";

/** A camera that shows nothing to anybody for this long is turned off. */
const IDLE = 120_000;
/** A reader that answers nothing for this long has stopped, whatever the reason. */
const SILENT = 10_000;

export type CameraState =
  | { name: "off"; trouble: Trouble | null }
  /** the browser is asking the learner */
  | { name: "asking" }
  /** the camera is on, the reader is still on its way */
  | { name: "fetching"; part: number }
  | { name: "on" };

/** One picture, read: its moment, by the clock of `performance.now()`, and the hand in it. */
export interface Seen {
  at: number;
  hand: Hand | null;
}

/** Shows a picture. It is dropped at once: nothing of it is left but what is on the screen. */
function show(board: HTMLCanvasElement, picture: ImageBitmap) {
  const { width, height } = picture;
  if (board.width !== width || board.height !== height) Object.assign(board, { width, height });
  board.getContext("2d")!.drawImage(picture, 0, 0);
  picture.close();
}

/**
 * Gives the pictures of the camera to the reader, one at a time: a slow device skips some, it never runs late. Each is
 * shown when it has been read and not before, so that what is drawn over the hand lies on the hand.
 */
function follow(
  video: HTMLVideoElement,
  board: HTMLCanvasElement,
  reader: () => HandReader | null,
  tell: (seen: Seen) => void,
  fail: () => void,
) {
  let live = true;
  let busy = false;
  let last = 0;
  let shown = -1;
  let silence = 0;
  let cancel = () => {};
  const each = (now: number, frame?: VideoFrameCallbackMetadata) => {
    if (!live) return;
    next();
    const at = frame?.captureTime ?? now;
    if (busy || at <= last || video.currentTime === shown || video.readyState < video.HAVE_CURRENT_DATA) return;
    last = at;
    shown = video.currentTime;
    busy = true;
    void look(at).finally(() => {
      busy = false;
    });
  };
  const look = async (at: number) => {
    const ready = reader();
    if (ready && !silence) silence = window.setTimeout(fail, SILENT);
    const [picture, same] = await Promise.all([createImageBitmap(video), ready && createImageBitmap(video)]);
    try {
      const hand = ready && same ? await ready.look(same) : null;
      if (!live) return picture.close();
      show(board, picture);
      if (!ready) return;
      window.clearTimeout(silence);
      silence = window.setTimeout(fail, SILENT);
      tell({ at, hand });
    } catch {
      picture.close();
      if (live) fail();
    }
  };
  const next = () => {
    if (typeof video.requestVideoFrameCallback === "function") {
      const handle = video.requestVideoFrameCallback(each);
      cancel = () => video.cancelVideoFrameCallback(handle);
    } else {
      const handle = requestAnimationFrame((now) => each(now));
      cancel = () => cancelAnimationFrame(handle);
    }
  };
  next();
  return () => {
    live = false;
    window.clearTimeout(silence);
    cancel();
  };
}

/**
 * The learner's hand, from the camera. It is turned on by a press and by nothing else, and it goes off with the page:
 * when the learner leaves, looks at another tab, or forgets it.
 */
export function useHandCamera(onSeen: (seen: Seen) => void): {
  state: CameraState;
  /** Where the camera plays, out of sight. */
  video: RefObject<HTMLVideoElement | null>;
  /** Where its pictures are shown, as the camera takes them: the page turns them round, as a mirror would. */
  board: RefObject<HTMLCanvasElement | null>;
  start: () => Promise<void>;
  stop: (trouble?: Trouble | null) => void;
  /** Something was done with it: it is not forgotten. */
  used: () => void;
} {
  const [state, setState] = useState<CameraState>({ name: "off", trouble: null });
  const video = useRef<HTMLVideoElement>(null);
  const board = useRef<HTMLCanvasElement>(null);
  const close = useRef<(() => void) | null>(null);
  const forgotten = useRef(0);
  const told = useRef(onSeen);
  useEffect(() => {
    told.current = onSeen;
  });

  const stop = useCallback((trouble: Trouble | null = null) => {
    if (!close.current) return;
    close.current();
    close.current = null;
    setState({ name: "off", trouble });
  }, []);

  const used = useCallback(() => {
    window.clearTimeout(forgotten.current);
    forgotten.current = window.setTimeout(() => stop("idle"), IDLE);
  }, [stop]);

  const start = useCallback(async () => {
    close.current?.();
    const undo: (() => void)[] = [];
    let live = true;
    /** What was opened is closed again, at once when the learner has already changed their mind. */
    const opened = (shut: () => void) => (live ? void undo.push(shut) : shut());
    const mine = () => {
      live = false;
      window.clearTimeout(forgotten.current);
      undo.splice(0).forEach((shut) => shut());
    };
    close.current = mine;
    const fail = (trouble: Trouble) => live && stop(trouble);
    // said before the eleven megabytes of the reader are asked for
    const cannot = unable();
    if (cannot) return void fail(cannot);

    setState({ name: "asking" });
    const giveUp = new AbortController();
    opened(() => giveUp.abort());
    let part = 0;
    let given = false;
    // both at once: the reader is on its way while the learner is being asked
    const reading = openReader((come) => {
      part = come;
      if (live && given) setState({ name: "fetching", part });
    }, giveUp.signal);
    reading.catch(() => undefined); // heard below, once the camera has answered
    try {
      const stream = await openCamera();
      opened(() => stream.getTracks().forEach((track) => track.stop()));
      if (!live) return;
      stream.getVideoTracks()[0].addEventListener("ended", () => fail("gone"));
      given = true;
      setState({ name: "fetching", part });
      const [film, shown] = [video.current!, board.current!];
      film.srcObject = stream;
      opened(() => {
        film.srcObject = null;
        shown.width = 0; // the last picture goes with the camera
      });
      await film.play();
      let reader: HandReader | null = null;
      opened(
        follow(
          film,
          shown,
          () => reader,
          (seen) => told.current(seen),
          () => fail("reader"),
        ),
      );
      reader = await reading;
      opened(reader.close);
      if (!live) return;
      setState({ name: "on" });
      used();
    } catch (error) {
      fail(error instanceof CameraTrouble ? error.trouble : "reader");
    }
  }, [stop, used]);

  useEffect(() => {
    const away = () => document.visibilityState === "hidden" && stop("hidden");
    document.addEventListener("visibilitychange", away);
    return () => {
      document.removeEventListener("visibilitychange", away);
      close.current?.();
      close.current = null;
    };
  }, [stop]);

  return { state, video, board, start, stop, used };
}

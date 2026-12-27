/** Sending a recording in pieces, so that a dropped connection costs one piece and not the whole film. */

export interface UploadState {
  id: string;
  received_bytes: number;
  size_bytes: number;
  /** the largest piece the server accepts; told when the upload is opened */
  chunk_bytes?: number;
  status: "open" | "complete" | "consumed";
}

/** The server holds a different number of bytes than the sender thought: continue from `received`. */
export class Behind extends Error {
  constructor(public received: number) {
    super("The server is at another offset.");
  }
}

/** The server will not take this upload, whatever is sent next. */
export class Refused extends Error {
  constructor(
    public status: number,
    detail: string,
  ) {
    super(detail);
  }
}

/** The person stopped the upload. */
export class Stopped extends Error {}

/** What sending needs from the network. The browser gives `fetch`; a test gives a table of answers. */
export interface Carrier {
  put(id: string, offset: number, piece: Blob, signal?: AbortSignal): Promise<UploadState>;
  state(id: string): Promise<UploadState>;
  wait(ms: number): Promise<void>;
}

/** What the server said about a piece, turned into a state or into the reason it has none. */
async function answer(response: Response): Promise<UploadState> {
  const data = (await response.json().catch(() => null)) as { detail?: unknown } | UploadState | null;
  if (response.ok) return data as UploadState;
  const detail = (data as { detail?: unknown } | null)?.detail as
    string | { message?: string; received_bytes?: unknown } | undefined;
  if (response.status === 409 && typeof detail === "object" && typeof detail.received_bytes === "number")
    throw new Behind(detail.received_bytes);
  // the server, or what stands in front of it, is unwell: worth asking again
  if (response.status >= 500) throw new Error(`The server answered ${response.status}.`);
  throw new Refused(response.status, typeof detail === "string" ? detail : (detail?.message ?? ""));
}

/**
 * The carrier of a browser. `send` is `fetch`; the session cookie travels with every piece.
 * A line that went quiet never answers, so a piece is given up after `patience` milliseconds
 * and counted as lost, like any other failure of the network.
 */
export function carrierOver(send: typeof fetch, patience = 90_000): Carrier {
  const within = async (
    ms: number,
    outer: AbortSignal | undefined,
    ask: (signal: AbortSignal) => Promise<Response>,
  ) => {
    const control = new AbortController();
    const stop = () => control.abort();
    outer?.addEventListener("abort", stop);
    const timer = setTimeout(stop, ms);
    try {
      return await answer(await ask(control.signal));
    } finally {
      clearTimeout(timer);
      outer?.removeEventListener("abort", stop);
    }
  };
  return {
    put: (id, offset, piece, signal) =>
      within(patience, signal, (quiet) =>
        send(`/api/v1/uploads/${id}?offset=${offset}`, {
          method: "PUT",
          credentials: "same-origin",
          headers: { "content-type": "application/octet-stream" },
          body: piece,
          signal: quiet,
        }),
      ),
    state: (id) =>
      within(Math.min(patience, 15_000), undefined, (quiet) =>
        send(`/api/v1/uploads/${id}`, { credentials: "same-origin", signal: quiet }),
      ),
    wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  };
}

/** What is sent at once on a line that works: small enough for the progress to move and for a loss to cost little. */
const PIECE = 1024 * 1024;
/** Each failure halves the piece, down to this: a weak line gets pieces it can carry before it is given up. */
const SMALLEST = 64 * 1024;

/**
 * Sends what the server does not hold yet, one piece at a time, and answers the final state.
 * A dropped connection is retried `tries` times in a row, each time with a smaller piece and
 * after asking the server where it is.
 */
export async function sendInPieces(
  file: Blob,
  start: UploadState,
  carrier: Carrier,
  onProgress: (received: number) => void = () => undefined,
  signal?: AbortSignal,
  tries = 4,
): Promise<UploadState> {
  let state = start;
  let failures = 0;
  let piece = Math.min(start.chunk_bytes ?? PIECE, PIECE);
  while (state.status === "open" && state.received_bytes < state.size_bytes) {
    if (signal?.aborted) throw new Stopped();
    const offset = state.received_bytes;
    try {
      state = { ...state, ...(await carrier.put(state.id, offset, file.slice(offset, offset + piece), signal)) };
      failures = 0;
      onProgress(state.received_bytes);
    } catch (error) {
      if (signal?.aborted) throw new Stopped();
      if (error instanceof Refused) throw error;
      if (error instanceof Behind) {
        state = { ...state, received_bytes: error.received };
        onProgress(state.received_bytes);
        continue;
      }
      failures += 1;
      if (failures > tries) throw error;
      piece = Math.max(Math.min(piece, SMALLEST), Math.floor(piece / 2));
      await carrier.wait(500 * 2 ** (failures - 1));
      try {
        state = { ...state, ...(await carrier.state(state.id)) };
      } catch {
        // still out of reach: the next round asks again
      }
    }
  }
  return state;
}

/** The same file chosen again is recognised by its name, its size and the day it was last changed. */
export const fileKey = (file: { name: string; size: number; lastModified: number }): string =>
  `${file.name}:${file.size}:${file.lastModified}`;

const KEPT = "athar_upload";

/** The upload left unfinished for this file on this device, if there is one. */
export function unfinished(key: string, store: Pick<Storage, "getItem"> | null): string | null {
  try {
    const kept = JSON.parse(store?.getItem(KEPT) ?? "null") as { key?: unknown; id?: unknown } | null;
    return kept && kept.key === key && typeof kept.id === "string" ? kept.id : null;
  } catch {
    return null;
  }
}

/** Remembers one upload, or forgets it with `null`. Storage that refuses (private windows) is not an error. */
export function remember(
  upload: { key: string; id: string } | null,
  store: Pick<Storage, "setItem" | "removeItem"> | null,
): void {
  try {
    if (upload) store?.setItem(KEPT, JSON.stringify(upload));
    else store?.removeItem(KEPT);
  } catch {
    // nothing is lost but the chance to continue after a restart
  }
}

/** 1536 → "1.5 KB". The units are the ones a file manager shows. */
export function fileSize(bytes: number, locale: string): string {
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = unit === 0 || value >= 100 ? 0 : 1;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits, numberingSystem: "latn" }).format(value)} ${units[unit]}`;
}

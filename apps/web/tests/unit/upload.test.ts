import { describe, expect, it } from "vitest";
import {
  Behind,
  carrierOver,
  fileKey,
  fileSize,
  Refused,
  remember,
  sendInPieces,
  Stopped,
  unfinished,
  type Carrier,
  type UploadState,
} from "@/lib/upload";

const film = (bytes: number) => new Blob([new Uint8Array(bytes)]);
const open = (size: number, received = 0, chunk = 4): UploadState => ({
  id: "u1",
  received_bytes: received,
  size_bytes: size,
  chunk_bytes: chunk,
  status: "open",
});

/** A server that keeps what it is sent, and a network that can be told to fail. */
function server(size: number, held = 0) {
  const calls: string[] = [];
  const waits: number[] = [];
  let plan: ((offset: number) => void) | undefined;
  const carrier: Carrier = {
    async put(id, offset, piece) {
      calls.push(`put ${offset}+${piece.size}`);
      plan?.(offset);
      if (offset !== held) throw new Behind(held);
      held += piece.size;
      return { id, received_bytes: held, size_bytes: size, status: held === size ? "complete" : "open" };
    },
    async state(id) {
      calls.push("state");
      return { id, received_bytes: held, size_bytes: size, status: held === size ? "complete" : "open" };
    },
    async wait(ms) {
      waits.push(ms);
    },
  };
  return {
    carrier,
    calls,
    waits,
    fail(next: (offset: number) => void) {
      plan = next;
    },
    lose(bytes: number) {
      held -= bytes;
    },
  };
}

describe("sending a recording in pieces", () => {
  it("cuts the file at the size the server gave and reports each piece", async () => {
    const { carrier, calls } = server(10);
    const seen: number[] = [];
    const end = await sendInPieces(film(10), open(10), carrier, (n) => seen.push(n));
    expect(calls).toEqual(["put 0+4", "put 4+4", "put 8+2"]);
    expect(seen).toEqual([4, 8, 10]);
    expect(end.status).toBe("complete");
  });

  it("continues an upload from what the server already holds", async () => {
    const { carrier, calls } = server(10, 8);
    await sendInPieces(film(10), open(10, 8), carrier);
    expect(calls).toEqual(["put 8+2"]);
  });

  it("sends nothing for an upload that is already complete", async () => {
    const { carrier, calls } = server(10, 10);
    const end = await sendInPieces(film(10), { ...open(10, 10), status: "complete" }, carrier);
    expect(calls).toEqual([]);
    expect(end.received_bytes).toBe(10);
  });

  it("goes back to where the server is when a piece was lost on the way", async () => {
    const net = server(10);
    let dropped = false;
    net.fail((offset) => {
      // the second piece reached the server, the answer did not: the server then forgets half of it
      if (offset === 8 && !dropped) {
        dropped = true;
        net.lose(2);
      }
    });
    const end = await sendInPieces(film(10), open(10), net.carrier);
    expect(net.calls).toEqual(["put 0+4", "put 4+4", "put 8+2", "put 6+4"]);
    expect(end.status).toBe("complete");
  });

  it("waits longer after each dropped connection, asks where the server is, and carries on", async () => {
    const net = server(8);
    let drops = 2;
    net.fail(() => {
      if (drops-- > 0) throw new TypeError("network");
    });
    const end = await sendInPieces(film(8), open(8), net.carrier);
    expect(net.waits).toEqual([500, 1000]);
    expect(net.calls).toEqual(["put 0+4", "state", "put 0+4", "state", "put 0+4", "put 4+4"]);
    expect(end.status).toBe("complete");
  });

  it("gives up after the tries it was allowed, with the network's own error", async () => {
    const net = server(8);
    net.fail(() => {
      throw new TypeError("network");
    });
    await expect(sendInPieces(film(8), open(8), net.carrier, undefined, undefined, 2)).rejects.toThrow("network");
    expect(net.waits).toEqual([500, 1000]);
  });

  it("stops at once when the server refuses the upload", async () => {
    const net = server(8);
    net.fail(() => {
      throw new Refused(413, "This piece is larger than announced.");
    });
    await expect(sendInPieces(film(8), open(8), net.carrier)).rejects.toBeInstanceOf(Refused);
    expect(net.calls).toEqual(["put 0+4"]);
    expect(net.waits).toEqual([]);
  });

  it("stops between two pieces when the person cancels", async () => {
    const net = server(12);
    const stop = new AbortController();
    const sending = sendInPieces(
      film(12),
      open(12),
      net.carrier,
      (received) => received === 4 && stop.abort(),
      stop.signal,
    );
    await expect(sending).rejects.toBeInstanceOf(Stopped);
    expect(net.calls).toEqual(["put 0+4"]);
  });
});

describe("an upload left unfinished", () => {
  const box = () => {
    const kept = new Map<string, string>();
    return {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
      removeItem: (k: string) => void kept.delete(k),
    };
  };
  const file = { name: "tour.mp4", size: 1200, lastModified: 1766700000000 };

  it("is found again for the same file only", () => {
    const store = box();
    remember({ key: fileKey(file), id: "u7" }, store);
    expect(unfinished(fileKey(file), store)).toBe("u7");
    expect(unfinished(fileKey({ ...file, size: 1201 }), store)).toBeNull();
    remember(null, store);
    expect(unfinished(fileKey(file), store)).toBeNull();
  });

  it("is simply not found when nothing can be kept or what was kept is damaged", () => {
    expect(unfinished("k", null)).toBeNull();
    expect(unfinished("k", { getItem: () => "{not json" })).toBeNull();
    expect(unfinished("k", { getItem: () => '{"key":"k","id":7}' })).toBeNull();
    expect(() =>
      remember(
        { key: "k", id: "u" },
        {
          setItem: () => {
            throw new Error("full");
          },
          removeItem: () => undefined,
        },
      ),
    ).not.toThrow();
  });
});

describe("the size of a file", () => {
  it("is written as a file manager writes it", () => {
    expect(fileSize(900, "en-GB")).toBe("900 B");
    expect(fileSize(1536, "en-GB")).toBe("1.5 KB");
    expect(fileSize(250 * 1024 * 1024, "en-GB")).toBe("250 MB");
    expect(fileSize(1.25 * 1024 ** 3, "fr-FR")).toBe("1,3 GB");
  });
});

describe("the size of a piece", () => {
  const MB = 1024 * 1024;

  it("is one megabyte on a line that works, whatever larger piece the server would take", async () => {
    const { carrier, calls } = server(3 * MB);
    await sendInPieces(film(3 * MB), open(3 * MB, 0, 4 * MB), carrier);
    expect(calls).toEqual([`put 0+${MB}`, `put ${MB}+${MB}`, `put ${2 * MB}+${MB}`]);
  });

  it("is halved by every failure, down to what a weak line can carry", async () => {
    const { carrier, calls, fail } = server(2 * MB);
    let failures = 3;
    fail(() => {
      if (failures-- > 0) throw new Error("dropped");
    });
    await sendInPieces(film(2 * MB), open(2 * MB, 0, 4 * MB), carrier);
    const sizes = calls.filter((call) => call.startsWith("put")).map((call) => Number(call.split("+")[1]));
    expect(sizes.slice(0, 4)).toEqual([MB, MB / 2, MB / 4, MB / 8]);
    expect(Math.min(...sizes.slice(0, -1))).toBe(MB / 8);
  });

  it("never goes under 64 KB", async () => {
    const { carrier, calls, fail } = server(MB);
    let failures = 4;
    fail(() => {
      if (failures-- > 0) throw new Error("dropped");
    });
    await sendInPieces(film(MB), open(MB, 0, 100 * 1024), carrier);
    const sizes = calls.filter((call) => call.startsWith("put")).map((call) => Number(call.split("+")[1]));
    expect(sizes.slice(0, 5)).toEqual([102400, 65536, 65536, 65536, 65536]);
  });
});

describe("the carrier of a browser", () => {
  const reply = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const asked: { url: string; init?: RequestInit }[] = [];
  const carrier = (...answers: Response[]) => {
    asked.length = 0;
    return carrierOver(async (url, init) => {
      asked.push({ url: String(url), init });
      return answers.shift() as Response;
    });
  };

  it("sends a piece as raw bytes to the offset it belongs at, with the session cookie", async () => {
    const state = { id: "u1", received_bytes: 4, size_bytes: 9, status: "open" };
    const piece = film(4);
    expect(await carrier(reply(200, state)).put("u1", 0, piece)).toEqual(state);
    expect(asked[0].url).toBe("/api/v1/uploads/u1?offset=0");
    expect(asked[0].init).toMatchObject({
      method: "PUT",
      credentials: "same-origin",
      headers: { "content-type": "application/octet-stream" },
    });
    expect(asked[0].init?.body).toBe(piece);
  });

  it("reads where the server is when it holds another number of bytes", async () => {
    const behind = reply(409, { detail: { message: "Continue from the received size.", received_bytes: 8 } });
    await expect(carrier(behind).put("u1", 4, film(4))).rejects.toMatchObject({ received: 8 });
  });

  it("takes a refusal as final: finished upload, piece too large, session ended", async () => {
    const finished = carrier(reply(409, { detail: "This upload is already finished." }));
    await expect(finished.put("u1", 0, film(1))).rejects.toBeInstanceOf(Refused);
    const large = carrier(reply(413, { detail: "This piece is larger than announced." }));
    await expect(large.put("u1", 0, film(1))).rejects.toMatchObject({ status: 413 });
    await expect(carrier(reply(401, { detail: "Sign in first." })).state("u1")).rejects.toMatchObject({ status: 401 });
  });

  it("takes an unwell server as a reason to ask again, not as a refusal", async () => {
    const error = await carrier(new Response("Bad gateway", { status: 502 }))
      .put("u1", 0, film(1))
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(Refused);
    expect(error).not.toBeInstanceOf(Behind);
  });

  it("gives up a piece on a line that went quiet, and counts it as lost", async () => {
    // a request that is only ever ended by being called off, as on a phone that left coverage
    const quiet: typeof fetch = (_url, init) =>
      new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("called off"))));
    const error = await carrierOver(quiet, 20)
      .put("u1", 0, film(1))
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(Refused);
  });

  it("stops a piece at once when the person stops the upload", async () => {
    const control = new AbortController();
    const quiet: typeof fetch = (_url, init) =>
      new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("called off"))));
    const sent = carrierOver(quiet, 60_000).put("u1", 0, film(1), control.signal);
    control.abort();
    await expect(sent).rejects.toThrow("called off");
  });

  it("sends a whole file through a server that drops a piece once", async () => {
    let held = 0;
    let dropped = false;
    const over = carrierOver(async (url, init) => {
      const offset = Number(new URL(String(url), "http://athar.test").searchParams.get("offset"));
      if (init?.method !== "PUT") return reply(200, { id: "u1", received_bytes: held, size_bytes: 10, status: "open" });
      if (offset === 4 && !dropped) {
        dropped = true;
        return new Response("", { status: 503 });
      }
      if (offset !== held) return reply(409, { detail: { message: "Continue", received_bytes: held } });
      held += (init.body as Blob).size;
      return reply(200, { id: "u1", received_bytes: held, size_bytes: 10, status: held === 10 ? "complete" : "open" });
    });
    const done = await sendInPieces(film(10), open(10), { ...over, wait: async () => undefined });
    expect(done).toMatchObject({ status: "complete", received_bytes: 10 });
  });
});

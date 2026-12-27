"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTrouble } from "@/components/form";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import {
  carrierOver,
  fileKey,
  fileSize,
  Refused,
  remember,
  sendInPieces,
  Stopped,
  unfinished,
  type UploadState,
} from "@/lib/upload";

/** Where the file of a new recording is on its way to the server. */
export type Sending =
  | { state: "none" }
  | { state: "sending"; file: File; id: string; received: number; resumed: boolean }
  | { state: "lost"; file: File; id: string; received: number }
  | { state: "done"; file: File; id: string };

/** A private window may refuse storage: the upload then works, and only cannot be continued after a restart. */
const store = (): Storage | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

/**
 * Sends one file in pieces as soon as it is chosen. The same file chosen again, after a lost
 * connection or a closed window, continues the upload it left on the server.
 */
export function useUpload(maxMb: number) {
  const { t, locale } = useT();
  const trouble = useTrouble();
  const [sending, setSending] = useState<Sending>({ state: "none" });
  const [problem, setProblem] = useState("");
  /** a file that could not start because this account's three places are taken */
  const [waiting, setWaiting] = useState<File | null>(null);
  const stop = useRef<AbortController | null>(null);
  const carrier = useMemo(() => carrierOver((input, init) => fetch(input, init)), []);

  // leaving the page stops the sending; what arrived is kept, and the same file continues it
  useEffect(() => () => stop.current?.abort(), []);

  const tooLarge = (file: File) => t("record.create.file.tooLarge", { size: fileSize(file.size, locale), mb: maxMb });

  const gone = () => {
    remember(null, store());
    setSending({ state: "none" });
    setProblem(t("record.create.error.gone"));
  };

  const run = async (file: File, start: UploadState, resumed: boolean) => {
    const control = new AbortController();
    stop.current = control;
    setProblem("");
    setSending({ state: "sending", file, id: start.id, received: start.received_bytes, resumed });
    try {
      const end = await sendInPieces(
        file,
        start,
        carrier,
        (received) =>
          setSending((now) => (now.state === "sending" && now.id === start.id ? { ...now, received } : now)),
        control.signal,
      );
      if (end.status !== "complete") throw new Refused(409, "");
      setSending({ state: "done", file, id: start.id });
    } catch (error) {
      if (error instanceof Stopped || control.signal.aborted) return;
      if (error instanceof Refused) {
        if (error.status === 404) return gone();
        remember(null, store());
        setSending({ state: "none" });
        setProblem(error.status === 401 ? t("state.signInNeeded") : t("record.create.file.refused"));
        return;
      }
      setSending((now) =>
        now.state === "sending" && now.id === start.id
          ? { state: "lost", file, id: start.id, received: now.received }
          : now,
      );
    }
  };

  const begin = async (file: File) => {
    const key = fileKey(file);
    const kept = unfinished(key, store());
    try {
      if (kept) {
        let state: UploadState | null = null;
        try {
          state = await carrier.state(kept);
        } catch (error) {
          // out of reach is not the same as gone: only a refusal makes this device forget the upload
          if (!(error instanceof Refused)) throw new ApiError(0, "");
        }
        if (state && state.size_bytes === file.size && state.status === "complete")
          return setSending({ state: "done", file, id: kept });
        if (state && state.size_bytes === file.size && state.status === "open")
          return void run(file, state, state.received_bytes > 0);
        remember(null, store());
      }
      const opened = await api.post<UploadState>("/uploads", { filename: file.name, size_bytes: file.size });
      remember({ key, id: opened.id }, store());
      void run(file, opened, false);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setWaiting(file);
        setProblem(t("record.create.file.busy"));
      } else setProblem(trouble(error, { 413: tooLarge(file), 422: t("record.create.file.refused") }));
    }
  };

  return {
    sending,
    problem,
    /** three unfinished uploads stand in the way of the file just chosen */
    blocked: waiting !== null,
    choose(file: File | null | undefined) {
      if (!file) return;
      setProblem("");
      setWaiting(null);
      if (file.size === 0) return setProblem(t("record.create.file.empty"));
      if (file.size > maxMb * 1024 * 1024) return setProblem(tooLarge(file));
      void begin(file);
    },
    /** Stops the sending and removes from the server what had arrived. */
    async drop() {
      stop.current?.abort();
      const id = sending.state === "none" ? null : sending.id;
      setSending({ state: "none" });
      setProblem("");
      setWaiting(null);
      remember(null, store());
      if (id) await api.del(`/uploads/${id}`).catch(() => undefined);
    },
    async resume() {
      if (sending.state !== "lost") return;
      const { file, id } = sending;
      try {
        void run(file, await carrier.state(id), true);
      } catch (error) {
        if (error instanceof Refused) gone();
        else setProblem(t("state.offline"));
      }
    },
    /** Clears this account's unfinished uploads, then sends the file that was waiting for a place. */
    async dropAll() {
      const file = waiting;
      if (!file) return;
      try {
        await api.del("/uploads");
        remember(null, store());
        setWaiting(null);
        setProblem("");
        void begin(file);
      } catch (error) {
        setProblem(trouble(error));
      }
    },
    /** The recording was made from this upload: nothing is left to continue. */
    used() {
      remember(null, store());
    },
    /** The server said the bytes are no recording: the file is let go and the reason is shown in its place. */
    refuse(reason: string) {
      remember(null, store());
      setSending({ state: "none" });
      setProblem(reason);
    },
  };
}

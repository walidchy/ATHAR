"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { noteChange, pageNow, useServed } from "@/lib/fresh";

export class ApiError extends Error {
  constructor(
    public status: number,
    public detail: unknown,
  ) {
    super(
      typeof detail === "string"
        ? detail
        : ((detail as { message?: string } | null)?.message ?? `Request failed (${status})`),
    );
  }
}

const lang = () => (typeof document === "undefined" ? "en" : document.documentElement.lang || "en");

/** What a browser still sends after its page is gone may not weigh more than this. */
const PARTING_BYTES = 60_000;

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const from = pageNow();
  const raw = typeof Blob !== "undefined" && body instanceof Blob;
  const sent = body === undefined ? undefined : raw ? (body as Blob) : JSON.stringify(body);
  const response = await fetch(`/api/v1${path}`, {
    method,
    credentials: "same-origin",
    headers: { "x-athar-lang": lang(), ...(body !== undefined && !raw ? { "content-type": "application/json" } : {}) },
    body: sent,
    // work is put down at the last moment too, when the page is being closed: the browser finishes sending it
    keepalive: method === "PUT" && typeof sent === "string" && sent.length < PARTING_BYTES,
  });
  if (response.ok && method !== "GET") noteChange(from);
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, data?.detail ?? data);
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body ?? {}),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body ?? {}),
  del: <T>(path: string, body?: unknown) => request<T>("DELETE", path, body),
};

/** Load a resource, reload it on demand, and keep the last value while reloading. */
export function useApi<T>(path: string | null, initial?: T) {
  const [data, setData] = useServed<T | undefined>(initial);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(path !== null && initial === undefined);
  const latest = useRef(0);
  const reload = useCallback(async () => {
    if (path === null) return;
    const ticket = ++latest.current;
    setLoading(true);
    try {
      const value = await api.get<T>(path);
      if (ticket === latest.current) {
        setData(value);
        setError(null);
      }
    } catch (e) {
      if (ticket === latest.current)
        setError(e instanceof ApiError ? e : new ApiError(0, "The server cannot be reached."));
    } finally {
      if (ticket === latest.current) setLoading(false);
    }
  }, [path, setData]);
  const first = useRef(true);
  useEffect(() => {
    // data rendered by the server is kept; everything else is fetched here
    if (first.current && initial !== undefined) {
      first.current = false;
      return;
    }
    first.current = false;
    void reload();
  }, [reload]); // eslint-disable-line react-hooks/exhaustive-deps
  return { data, error, loading, reload, setData };
}

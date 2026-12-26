"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { ArrowRight, Search } from "lucide-react";
import { Spinner } from "@/components/ui";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import { clock } from "@/lib/format";
import type { SearchResult } from "@/lib/types";

/** Public search over approved lessons and recordings. It shows passages, never a made-up answer. */
export function AskSources({
  compact = false,
  craft,
  examples,
  placeholder,
}: {
  compact?: boolean;
  craft?: string;
  examples?: string[];
  placeholder?: string;
}) {
  const { t } = useT();
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState("");
  const field = useId();

  const run = async (text: string) => {
    const q = text.trim();
    if (q.length < 3) return;
    setBusy(true);
    setError("");
    try {
      setResult(
        await api.get<SearchResult>(
          `/search?q=${encodeURIComponent(q)}${craft ? `&craft=${encodeURIComponent(craft)}` : ""}`,
        ),
      );
    } catch (e) {
      setResult(null);
      setError(e instanceof ApiError && e.status === 429 ? t("state.tooMany") : t("state.offline"));
    } finally {
      setBusy(false);
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(query);
  };
  const kind = { lesson: t("ask.kindLesson"), transcript: t("ask.kindTranscript"), craft: t("ask.kindCraft") };
  const answered = result && (result.grounded || result.related) && result.hits.length > 0;

  return (
    <div>
      <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row" role="search">
        <label className="sr-only" htmlFor={field}>
          {t("ask.label")}
        </label>
        <input
          id={field}
          className="field flex-1"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder ?? t("ask.placeholder")}
          maxLength={200}
          autoComplete="off"
        />
        <button className="btn btn-env" disabled={busy || query.trim().length < 3}>
          <Search size={17} aria-hidden="true" />
          {t("ask.button")}
        </button>
      </form>
      {(!compact || examples?.length) && (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted">
          {t("ask.examples")}
          {(examples ?? [t("ask.ex1"), t("ask.ex2"), t("ask.ex3")]).map((text) => (
            <button
              key={text}
              type="button"
              className="chip hover:bg-[var(--line)]"
              onClick={() => {
                setQuery(text);
                void run(text);
              }}
            >
              {text}
            </button>
          ))}
        </p>
      )}
      <div className="mt-5 min-h-10" aria-live="polite">
        {busy && <Spinner label={t("state.loading")} />}
        {error && <p className="text-[var(--warn)]">{error}</p>}
        {!busy && result && !answered && (
          <div className="border-s-4 border-[var(--warn)] ps-4">
            <p className="font-semibold">{t("ask.none")}</p>
            <p className="text-muted">
              {t("ask.noneBody")}{" "}
              <Link href="/contribute" className="font-semibold text-[var(--env-text)] underline underline-offset-4">
                {t("nav.contribute")}
              </Link>
            </p>
          </div>
        )}
        {!busy && answered && (
          <div>
            <p
              className="mb-3 text-sm font-semibold"
              style={{ color: result.grounded ? "var(--ok)" : "var(--env-accent2)" }}
            >
              {result.grounded ? t("ask.grounded") : t("ask.related")}
            </p>
            <ol className="space-y-3">
              {result.hits.slice(0, result.grounded ? 3 : 1).map((hit) => (
                <li key={hit.n} className="panel p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                    {kind[hit.kind]}
                    {hit.context ? ` · ${hit.context}` : ""}
                    {hit.start_seconds != null ? ` · ${clock(hit.start_seconds)}` : ""}
                  </p>
                  <p className="mt-1 font-semibold">{hit.title}</p>
                  <blockquote className="mt-1 text-[0.95rem] text-muted">
                    “{hit.quote.length > 260 ? `${hit.quote.slice(0, 260)}…` : hit.quote}”
                  </blockquote>
                  {hit.href && (
                    <Link
                      href={hit.href}
                      className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-[var(--env-text)] underline-offset-4 hover:underline"
                    >
                      {t("ask.openPassage")}
                      <ArrowRight size={14} aria-hidden="true" className="rtl:rotate-180" />
                    </Link>
                  )}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}

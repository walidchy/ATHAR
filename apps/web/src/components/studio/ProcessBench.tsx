"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { Button } from "@/components/Button";
import { useT } from "@/i18n/client";
import type { BenchProps } from "@/lib/studio";

interface Step {
  id: string;
  title: string;
  keyframe: string | null;
}
interface PState {
  order?: string[];
  tools?: Record<string, string>;
}

const still = (keyframe: string) =>
  keyframe.startsWith("/") ? keyframe : `/api/v1/media/${encodeURIComponent(keyframe)}`;

/** The frame a reviewer kept for this gesture, cut from the recording itself. */
function Frame({ step }: { step: Step }) {
  return step.keyframe ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={still(step.keyframe)} alt="" loading="lazy" className="h-16 w-28 shrink-0 bg-line object-cover" />
  ) : (
    <span className="h-16 w-28 shrink-0 bg-line" aria-hidden="true" />
  );
}

/**
 * The bench every recorded craft gets: the steps a reviewer confirmed in the
 * recording, to put back in order, then to match with their tools.
 */
export function ProcessBench({ shop, challenge, state, set }: BenchProps<PState>) {
  const { t } = useT();
  const [said, setSaid] = useState("");
  const tray = useRef<HTMLUListElement>(null);
  const line = useRef<HTMLOListElement>(null);
  const def = shop.definition as unknown as { steps: Step[]; toolChoices: string[] };
  const steps = def.steps ?? [];
  const byId = new Map(steps.map((s) => [s.id, s]));

  if (challenge.id === "tools") {
    const chosen = state.tools ?? {};
    return (
      <div
        className="p-4 sm:p-6 lg:absolute lg:inset-0 lg:overflow-y-auto"
        style={{ background: "color-mix(in srgb, var(--env-accent) 7%, var(--bg))" }}
      >
        <ol className="mx-auto max-w-2xl space-y-2">
          {steps.map((step, i) => (
            <li key={step.id} className="flex flex-wrap items-center gap-3 border border-line bg-card p-3">
              <Frame step={step} />
              <label htmlFor={`tool-${step.id}`} className="min-w-0 flex-1 text-sm font-semibold">
                {step.title}
              </label>
              <select
                id={`tool-${step.id}`}
                className="field field-sm min-w-40"
                value={chosen[step.id] ?? ""}
                onChange={(e) => set({ ...state, tools: { ...chosen, [step.id]: e.target.value } })}
                aria-describedby={i === 0 ? "tools-help" : undefined}
              >
                <option value="">{t("studio.process.choose")}</option>
                {def.toolChoices.map((choice) => (
                  <option key={choice} value={choice}>
                    {choice}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  const order = (state.order ?? []).filter((id) => byId.has(id));
  const waiting = steps.filter((s) => !order.includes(s.id));
  /** Writes the new order at once, so that the focus can follow a step to where it went, and says its place. */
  const put = (next: string[], id: string) => {
    flushSync(() => {
      set({ ...state, order: next });
      const at = next.indexOf(id);
      const step = byId.get(id)!.title;
      setSaid(at < 0 ? step : t("studio.process.at", { step, n: at + 1, total: steps.length }));
    });
  };
  const add = (id: string, i: number) => {
    put([...order, id], id);
    const left = tray.current?.querySelectorAll("button") ?? [];
    (left[Math.min(i, left.length - 1)] ?? line.current)?.focus();
  };
  const swap = (i: number, j: number) => {
    const next = [...order];
    [next[i], next[j]] = [next[j], next[i]];
    put(next, order[i]);
  };
  const take = (id: string) => {
    put(
      order.filter((other) => other !== id),
      id,
    );
    tray.current?.querySelector<HTMLElement>(`[data-step="${CSS.escape(id)}"]`)?.focus();
  };

  return (
    <div className="grid gap-px bg-line md:grid-cols-2 lg:absolute lg:inset-0 lg:overflow-hidden">
      <section className="bg-card p-4 lg:overflow-y-auto" aria-labelledby="process-tray">
        <h2 id="process-tray" className="eyebrow flex gap-x-2.5">
          {t("studio.process.tray")}
          <span className="tabular-nums">{waiting.length}</span>
        </h2>
        <ul ref={tray} className="mt-3 space-y-2">
          {waiting.map((step, i) => (
            <li key={step.id}>
              <button
                type="button"
                data-step={step.id}
                onClick={() => add(step.id, i)}
                aria-label={`${t("studio.process.add")}: ${step.title}`}
                className="flex w-full items-center gap-3 border border-line bg-raise p-2 text-start transition-colors hover:border-fg"
              >
                <Frame step={step} />
                <span className="min-w-0 flex-1 text-sm font-semibold">{step.title}</span>
                <Plus size={18} aria-hidden="true" className="me-1 shrink-0 text-muted" />
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section
        className="p-4 lg:overflow-y-auto"
        style={{ background: "color-mix(in srgb, var(--env-accent) 7%, var(--bg))" }}
        aria-labelledby="process-line"
      >
        <h2 id="process-line" className="eyebrow flex gap-x-2.5">
          {t("studio.process.line")}
          <span className="tabular-nums">
            {order.length} / {steps.length}
          </span>
        </h2>
        {!order.length && <p className="mt-3 text-sm text-muted">{t("studio.process.emptyLine")}</p>}
        <p className="sr-only" aria-live="polite">
          {said}
        </p>
        <ol ref={line} tabIndex={-1} aria-labelledby="process-line" className="mt-3 space-y-2 outline-none">
          {order.map((id, i) => {
            const step = byId.get(id)!;
            return (
              <li key={id} className="flex flex-wrap items-center gap-3 border border-line bg-card p-2">
                <span className="grid h-7 w-7 shrink-0 place-items-center bg-envfill text-xs font-bold text-ivory">
                  {i + 1}
                </span>
                <Frame step={step} />
                <span className="min-w-0 flex-1 basis-40 text-sm font-semibold">{step.title}</span>
                <span className="ms-auto flex shrink-0 gap-1">
                  <Button
                    className="tool"
                    off={i === 0}
                    onClick={() => swap(i, i - 1)}
                    aria-label={`${t("studio.process.up")}: ${step.title}`}
                  >
                    <ArrowUp size={16} aria-hidden="true" />
                  </Button>
                  <Button
                    className="tool"
                    off={i === order.length - 1}
                    onClick={() => swap(i, i + 1)}
                    aria-label={`${t("studio.process.down")}: ${step.title}`}
                  >
                    <ArrowDown size={16} aria-hidden="true" />
                  </Button>
                  <button
                    type="button"
                    className="tool"
                    onClick={() => take(id)}
                    aria-label={`${t("studio.process.take")}: ${step.title}`}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </span>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

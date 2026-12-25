import React from "react";
import Link from "next/link";

export default function MissionPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--athar-terracotta)]">ATHAR — أثر</p>
        <h1 className="text-4xl font-bold">Human knowledge should never be lost.</h1>
        <p className="text-lg text-[var(--athar-ink-muted)]">Born in Morocco. Built for humanity.</p>
      </div>
      <div className="athar-card p-8 space-y-4 text-sm leading-relaxed text-[var(--athar-ink-muted)]">
        <p>
          Across workshops, valleys, and cities, master craftspeople hold decades of practical insight that rarely enters
          structured curricula. Passive video libraries fragment that wisdom without helping young people build verifiable understanding.
        </p>
        <p>
          ATHAR transforms authorized educational resources into grounded courses, multilingual explanations, relational knowledge graphs,
          and deterministic virtual workshops — always complementing human experts rather than pretending to replace them.
        </p>
        <p>
          Maintained by <a href="https://walidchyboub.com/" target="_blank" rel="noreferrer" className="underline text-[var(--athar-ink)]">Walid Chyboub</a> (chyboubwalid@gmail.com).
        </p>
      </div>
      <div className="flex gap-3">
        <Link href="/crafts" className="athar-btn-primary rounded-md px-5 py-2.5 text-sm font-semibold">Explore Crafts</Link>
        <Link href="/roadmap" className="athar-btn-outline rounded-md px-5 py-2.5 text-sm font-semibold">View Roadmap</Link>
      </div>
    </div>
  );
}

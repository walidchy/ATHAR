import React from "react";
import Link from "next/link";

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 space-y-5 text-sm leading-relaxed text-[var(--athar-ink-muted)]">
      <h1 className="text-3xl font-bold text-[var(--athar-ink)]">About ATHAR — أثر</h1>
      <p>Created by <a href="https://walidchyboub.com/" target="_blank" rel="noreferrer" className="underline text-[var(--athar-ink)]">Walid Chyboub</a> (chyboubwalid@gmail.com) as a long-term engineering platform dedicated to preserving human craftsmanship and practical expertise through responsible AI and interactive simulation.</p>
      <Link href="/crafts" className="athar-btn-primary inline-block rounded-md px-4 py-2 text-xs font-semibold">Explore Flagship Crafts</Link>
    </div>
  );
}

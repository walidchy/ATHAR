"use client";

import React from "react";
import Link from "next/link";
import { AtharLogo } from "@/components/brand/AtharLogo";
import { useI18n } from "@/lib/i18n";

export function Footer() {
  const { t } = useI18n();
  return (
    <footer className="border-t border-[var(--athar-border)] bg-[var(--athar-surface)]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2 space-y-4">
            <AtharLogo />
            <p className="max-w-md text-sm leading-relaxed text-[var(--athar-ink-muted)]">
              {t("footer_tagline")}
            </p>
            <p className="text-xs text-[var(--athar-ink-muted)]">
              Born in Morocco. Built for humanity. Maintained by{" "}
              <a
                href="https://walidchyboub.com/"
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-[var(--athar-ink)]"
              >
                Walid Chyboub
              </a>{" "}
              (chyboubwalid@gmail.com).
            </p>
          </div>
          <div className="space-y-2.5 text-sm">
            <h3 className="font-semibold text-[var(--athar-ink)]">Platform</h3>
            <ul className="space-y-2 text-[var(--athar-ink-muted)]">
              <li><Link href="/crafts" className="hover:text-[var(--athar-ink)]">Crafts Catalog</Link></li>
              <li><Link href="/courses" className="hover:text-[var(--athar-ink)]">Structured Courses</Link></li>
              <li><Link href="/workshops" className="hover:text-[var(--athar-ink)]">Virtual Workshops</Link></li>
              <li><Link href="/knowledge-map" className="hover:text-[var(--athar-ink)]">Knowledge Map</Link></li>
              <li><Link href="/roadmap" className="hover:text-[var(--athar-ink)]">Roadmap</Link></li>
            </ul>
          </div>
          <div className="space-y-2.5 text-sm">
            <h3 className="font-semibold text-[var(--athar-ink)]">Governance</h3>
            <ul className="space-y-2 text-[var(--athar-ink-muted)]">
              <li><Link href="/mission" className="hover:text-[var(--athar-ink)]">Mission & Heritage</Link></li>
              <li><Link href="/content-policy" className="hover:text-[var(--athar-ink)]">Content & Rights Policy</Link></li>
              <li><Link href="/privacy" className="hover:text-[var(--athar-ink)]">Privacy (Law 09-08)</Link></li>
              <li><Link href="/terms" className="hover:text-[var(--athar-ink)]">Terms & Safety Notice</Link></li>
              <li><Link href="/about" className="hover:text-[var(--athar-ink)]">About</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 border-t border-[var(--athar-border)] pt-6 flex flex-col sm:flex-row justify-between gap-2 text-xs text-[var(--athar-ink-muted)]">
          <span>© 2026 ATHAR — أثر. Open educational platform under MIT License.</span>
          <span>Digital simulations support conceptual learning and do not certify physical craftsmanship.</span>
        </div>
      </div>
    </footer>
  );
}

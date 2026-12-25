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
              {t("footer_origin")}{" "}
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
            <h3 className="font-semibold text-[var(--athar-ink)]">{t("footer_platform")}</h3>
            <ul className="space-y-2 text-[var(--athar-ink-muted)]">
              <li><Link href="/crafts" className="hover:text-[var(--athar-ink)]">{t("footer_catalog")}</Link></li>
              <li><Link href="/courses" className="hover:text-[var(--athar-ink)]">{t("footer_courses")}</Link></li>
              <li><Link href="/workshops" className="hover:text-[var(--athar-ink)]">{t("footer_workshops")}</Link></li>
              <li><Link href="/knowledge-map" className="hover:text-[var(--athar-ink)]">{t("footer_knowledge")}</Link></li>
              <li><Link href="/roadmap" className="hover:text-[var(--athar-ink)]">{t("footer_roadmap")}</Link></li>
            </ul>
          </div>
          <div className="space-y-2.5 text-sm">
            <h3 className="font-semibold text-[var(--athar-ink)]">{t("footer_governance")}</h3>
            <ul className="space-y-2 text-[var(--athar-ink-muted)]">
              <li><Link href="/mission" className="hover:text-[var(--athar-ink)]">{t("footer_mission")}</Link></li>
              <li><Link href="/content-policy" className="hover:text-[var(--athar-ink)]">{t("footer_rights")}</Link></li>
              <li><Link href="/privacy" className="hover:text-[var(--athar-ink)]">{t("footer_privacy")}</Link></li>
              <li><Link href="/terms" className="hover:text-[var(--athar-ink)]">{t("footer_terms")}</Link></li>
              <li><Link href="/about" className="hover:text-[var(--athar-ink)]">{t("footer_about")}</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 border-t border-[var(--athar-border)] pt-6 flex flex-col sm:flex-row justify-between gap-2 text-xs text-[var(--athar-ink-muted)]">
          <span>© {new Date().getFullYear()} ATHAR — أثر. {t("footer_license")}</span>
          <span>{t("footer_safety")}</span>
        </div>
      </div>
    </footer>
  );
}

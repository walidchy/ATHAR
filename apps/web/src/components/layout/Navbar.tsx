"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, Moon, Sun, X, Globe } from "lucide-react";
import { AtharLogo } from "@/components/brand/AtharLogo";
import { useAuth, useTheme } from "@/lib/auth";
import { useI18n, Locale } from "@/lib/i18n";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, hasRole } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { locale, setLocale, t } = useI18n();
  const [open, setOpen] = useState(false);

  const links = [
    { href: "/crafts", label: t("nav_crafts") },
    { href: "/courses", label: t("nav_courses") },
    { href: "/workshops", label: t("nav_workshops") },
    { href: "/knowledge-map", label: t("nav_knowledge") },
    { href: "/mission", label: t("nav_mission") },
  ];

  const handleLogout = async () => {
    await logout();
    setOpen(false);
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--athar-border)] bg-[var(--athar-bg)]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="hover:opacity-90 transition-opacity">
          <AtharLogo />
        </Link>

        <nav className="hidden lg:flex items-center gap-6" aria-label="Primary navigation">
          {links.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`text-sm font-medium transition-colors ${
                  active
                    ? "text-[var(--athar-atlas)] underline decoration-2 underline-offset-8"
                    : "text-[var(--athar-ink-muted)] hover:text-[var(--athar-ink)]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          {user && (
            <>
              <Link
                href="/dashboard"
                className={`text-sm font-medium ${
                  pathname === "/dashboard"
                    ? "text-[var(--athar-atlas)]"
                    : "text-[var(--athar-ink-muted)] hover:text-[var(--athar-ink)]"
                }`}
              >
                {t("nav_dashboard")}
              </Link>
              <Link
                href="/tutor"
                className={`text-sm font-medium ${
                  pathname === "/tutor"
                    ? "text-[var(--athar-atlas)]"
                    : "text-[var(--athar-ink-muted)] hover:text-[var(--athar-ink)]"
                }`}
              >
                {t("nav_tutor")}
              </Link>
            </>
          )}
          {hasRole("admin", "reviewer") && (
            <Link
              href="/admin"
              className="text-sm font-medium text-[var(--athar-terracotta)] hover:opacity-80"
            >
              {t("nav_admin")}
            </Link>
          )}
        </nav>

        <div className="hidden lg:flex items-center gap-2.5">
          <div className="inline-flex items-center gap-1 rounded-md border border-[var(--athar-border)] px-2 py-1 text-xs">
            <Globe className="h-3.5 w-3.5 text-[var(--athar-ink-muted)]" />
            {(["en", "fr", "ar"] as Locale[]).map((l) => (
              <button
                key={l}
                onClick={() => setLocale(l)}
                aria-pressed={locale === l}
                className={`px-1.5 py-0.5 rounded uppercase font-medium ${
                  locale === l
                    ? "bg-[var(--athar-atlas)] text-[#FBF7F0]"
                    : "text-[var(--athar-ink-muted)] hover:text-[var(--athar-ink)]"
                }`}
                aria-label={`${t("language_label")} ${l}`}
              >
                {l}
              </button>
            ))}
          </div>

          <button
            onClick={toggleTheme}
            className="rounded-md border border-[var(--athar-border)] p-2 text-[var(--athar-ink)] hover:bg-[var(--athar-surface-muted)]"
            aria-label={t("theme_toggle")}
            aria-pressed={theme === "dark"}
          >
            {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/profile"
                className="text-xs font-medium text-[var(--athar-ink-muted)] hover:text-[var(--athar-ink)]"
              >
                {user.full_name.split(" ")[0]}
              </Link>
              <button
                onClick={handleLogout}
                className="athar-btn-outline rounded-md px-3 py-1.5 text-xs font-medium"
              >
                {t("nav_signout")}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="athar-btn-outline rounded-md px-3.5 py-1.5 text-sm font-medium"
              >
                {t("nav_signin")}
              </Link>
              <Link
                href="/register"
                className="athar-btn-primary rounded-md px-3.5 py-1.5 text-sm font-medium"
              >
                {t("nav_register")}
              </Link>
            </div>
          )}
        </div>

        <button
          onClick={() => setOpen((isOpen) => !isOpen)}
          className="lg:hidden rounded-md border border-[var(--athar-border)] p-2"
          aria-label={open ? t("menu_close") : t("menu_open")}
          aria-expanded={open}
          aria-controls="mobile-navigation"
          type="button"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div
          id="mobile-navigation"
          className="lg:hidden border-t border-[var(--athar-border)] bg-[var(--athar-surface)] px-4 py-4 space-y-3"
        >
          <div className="flex flex-col gap-2">
            {links.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-md px-2 py-1.5 text-sm font-medium ${
                    active
                      ? "bg-[var(--athar-surface-muted)] text-[var(--athar-atlas)]"
                      : "text-[var(--athar-ink-muted)] hover:bg-[var(--athar-surface-muted)] hover:text-[var(--athar-ink)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            {user && (
              <>
                <Link href="/profile" onClick={() => setOpen(false)} className="py-1.5 text-sm font-medium">
                  {t("nav_profile")}
                </Link>
                <Link href="/dashboard" onClick={() => setOpen(false)} className="py-1.5 text-sm font-medium">
                  {t("nav_dashboard")}
                </Link>
                <Link href="/tutor" onClick={() => setOpen(false)} className="py-1.5 text-sm font-medium">
                  {t("nav_tutor")}
                </Link>
              </>
            )}
            {hasRole("admin", "reviewer") && (
              <Link href="/admin" onClick={() => setOpen(false)} aria-current={pathname === "/admin" ? "page" : undefined} className="py-1.5 text-sm font-medium text-[var(--athar-terracotta)]">
                {t("nav_admin")}
              </Link>
            )}
          </div>
          <div className="flex items-center justify-between border-t border-[var(--athar-border)] pt-3">
            <div className="flex gap-1">
              {(["en", "fr", "ar"] as Locale[]).map((l) => (
                <button
                  key={l}
                  onClick={() => setLocale(l)}
                  aria-pressed={locale === l}
                  aria-label={`${t("language_label")} ${l}`}
                  className={`px-2 py-1 text-xs rounded uppercase ${
                    locale === l ? "bg-[var(--athar-atlas)] text-white" : "border border-[var(--athar-border)]"
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
            <button
              onClick={toggleTheme}
              className="rounded-md border border-[var(--athar-border)] p-1.5"
              aria-label={t("theme_toggle")}
              aria-pressed={theme === "dark"}
              type="button"
            >
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
          </div>
          <div className="flex gap-2 pt-1">
            {user ? (
              <button onClick={handleLogout} className="athar-btn-outline w-full rounded-md py-2 text-sm">
                {t("nav_signout")}
              </button>
            ) : (
              <>
                <Link href="/login" onClick={() => setOpen(false)} className="athar-btn-outline flex-1 rounded-md py-2 text-center text-sm">
                  {t("nav_signin")}
                </Link>
                <Link href="/register" onClick={() => setOpen(false)} className="athar-btn-primary flex-1 rounded-md py-2 text-center text-sm">
                  {t("nav_register")}
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

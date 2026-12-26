"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Languages, LogOut, Menu as MenuIcon, Moon, Sun, UserRound, X } from "lucide-react";
import { Logo } from "@/components/Logo";
import { useTheme } from "@/components/Providers";
import { LOCALES, LOCALE_NAMES, type Locale } from "@/i18n";
import { useT } from "@/i18n/client";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { signInHref } from "@/lib/door";
import { cx } from "@/lib/format";

function Popover({
  label,
  button,
  children,
  align = "end",
}: {
  label: string;
  button: ReactNode;
  children: (close: () => void) => ReactNode;
  align?: "start" | "end";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 items-center gap-1 px-2 text-sm font-semibold hover:bg-[var(--line)]"
      >
        {button}
      </button>
      {open && (
        <div
          role="menu"
          className={cx(
            "absolute top-full z-50 mt-1 min-w-48 border border-line bg-raise py-1 shadow-xl",
            align === "end" ? "end-0" : "start-0",
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

const item = "flex w-full items-center gap-2 px-4 py-2 text-start text-sm hover:bg-[var(--line)]";

export function Header() {
  const { t, locale } = useT();
  const { user, signOut, has } = useAuth();
  const { theme, setTheme } = useTheme();
  const path = usePathname();
  const router = useRouter();
  const [drawer, setDrawer] = useState(false);
  useEffect(() => setDrawer(false), [path]);
  // signing in from any page comes back to it; from the landing page there is nothing to come back to
  const back = path && path !== "/" ? path : "";
  useEffect(() => {
    document.body.style.overflow = drawer ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawer]);

  const links = [
    { href: "/crafts", label: t("nav.atlas") },
    { href: "/courses", label: t("nav.courses") },
    { href: "/workshops", label: t("nav.workshops") },
    { href: "/paths", label: t("nav.paths") },
    { href: "/contribute", label: t("nav.contribute") },
  ];
  const mine = user
    ? [
        { href: "/dashboard", label: t("nav.dashboard") },
        { href: "/tutor", label: t("nav.tutor") },
        ...(has("artisan", "admin") ? [{ href: "/studio", label: t("nav.studio") }] : []),
        ...(has("reviewer", "admin") ? [{ href: "/review", label: t("nav.review") }] : []),
        ...(has("admin") ? [{ href: "/admin", label: t("nav.admin") }] : []),
        { href: "/profile", label: t("nav.profile") },
      ]
    : [];
  // a lesson is read under /learn, but it belongs to the lessons
  const active = (href: string) =>
    path === href || path.startsWith(`${href}/`) || (href === "/courses" && path.startsWith("/learn/"));
  /** A lesson is a workspace wider than a page: the header lines up with it. */
  const wide = path.startsWith("/learn/");

  const chooseLocale = async (next: Locale) => {
    document.cookie = `athar_locale=${next}; path=/; max-age=31536000; samesite=lax`;
    if (user) await api.patch("/users/me/profile", { language: next }).catch(() => undefined);
    window.location.reload();
  };
  const leave = async () => {
    await signOut();
    router.push("/");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg">
      <a href="#content" className="skip btn btn-sm">
        {t("nav.skip")}
      </a>
      <div className={cx("flex h-16 items-center gap-4", wide ? "mx-auto w-[min(100%-2.5rem,90rem)]" : "wrap")}>
        <Link href="/" aria-label={t("nav.home")} className="shrink-0">
          <Logo />
        </Link>
        <nav aria-label={t("nav.menu")} className="ms-4 hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={active(l.href) ? "page" : undefined}
              className={cx(
                "relative px-3 py-2 text-[0.95rem] font-medium hover:text-[var(--env-text)]",
                active(l.href) &&
                  "text-[var(--env-text)] after:absolute after:inset-x-3 after:-bottom-[13px] after:h-[3px] after:bg-[var(--env-accent)]",
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ms-auto flex items-center gap-1">
          <Popover
            label={t("nav.language")}
            button={
              <>
                <Languages size={18} aria-hidden="true" />
                <span className="hidden sm:inline">{LOCALE_NAMES[locale]}</span>
              </>
            }
          >
            {() =>
              LOCALES.map((code) => (
                <button
                  key={code}
                  role="menuitemradio"
                  aria-checked={code === locale}
                  lang={code}
                  onClick={() => chooseLocale(code)}
                  className={cx(item, code === locale && "font-bold")}
                >
                  {LOCALE_NAMES[code]}
                </button>
              ))
            }
          </Popover>
          <button
            type="button"
            aria-label={t("nav.theme")}
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="flex h-10 w-10 items-center justify-center hover:bg-[var(--line)]"
          >
            {theme === "dark" ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>
          {user ? (
            <div className="hidden lg:block">
              <Popover
                label={t("nav.account")}
                button={
                  <>
                    <UserRound size={18} aria-hidden="true" />
                    <span className="max-w-32 truncate">{user.full_name.split(" ")[0]}</span>
                    <ChevronDown size={14} aria-hidden="true" />
                  </>
                }
              >
                {(close) => (
                  <>
                    {mine.map((l) => (
                      <Link key={l.href} role="menuitem" href={l.href} onClick={close} className={item}>
                        {l.label}
                      </Link>
                    ))}
                    <div className="rule my-1" />
                    <button role="menuitem" onClick={leave} className={item}>
                      <LogOut size={15} aria-hidden="true" />
                      {t("nav.signOut")}
                    </button>
                  </>
                )}
              </Popover>
            </div>
          ) : (
            <div className="hidden items-center gap-2 lg:flex">
              <Link href={signInHref(back)} className="px-3 py-2 text-[0.95rem] font-semibold hover:underline">
                {t("nav.signIn")}
              </Link>
              <Link href={signInHref(back, "register")} className="btn btn-sm">
                {t("nav.register")}
              </Link>
            </div>
          )}
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center hover:bg-[var(--line)] lg:hidden"
            aria-label={t("nav.menu")}
            aria-expanded={drawer}
            onClick={() => setDrawer(true)}
          >
            <MenuIcon size={22} aria-hidden="true" />
          </button>
        </div>
      </div>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t("nav.menu")}>
          <button
            className="absolute inset-0 bg-black/50"
            aria-label={t("nav.close")}
            onClick={() => setDrawer(false)}
          />
          <div className="absolute inset-y-0 end-0 flex w-[min(88vw,22rem)] flex-col overflow-y-auto bg-bg p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <Logo compact />
              <button
                className="flex h-10 w-10 items-center justify-center"
                aria-label={t("nav.close")}
                onClick={() => setDrawer(false)}
              >
                <X size={22} aria-hidden="true" />
              </button>
            </div>
            <nav className="mt-6 flex flex-col">
              {[...links, ...mine].map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className={cx(
                    "border-b border-line py-3 text-lg font-medium",
                    active(l.href) && "text-[var(--env-text)]",
                  )}
                >
                  {l.label}
                </Link>
              ))}
            </nav>
            <div className="mt-6 flex flex-col gap-3">
              {user ? (
                <button onClick={leave} className="btn btn-ghost">
                  <LogOut size={16} aria-hidden="true" />
                  {t("nav.signOut")}
                </button>
              ) : (
                <>
                  <Link href={signInHref(back, "register")} className="btn">
                    {t("nav.register")}
                  </Link>
                  <Link href={signInHref(back)} className="btn btn-ghost">
                    {t("nav.signIn")}
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

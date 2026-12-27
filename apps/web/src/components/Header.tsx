"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronDown, Languages, LogOut, Menu as MenuIcon, Moon, Sun, UserRound, X } from "lucide-react";
import { Logo } from "@/components/Logo";
import { useMissing, useTheme } from "@/components/Providers";
import { LOCALES, LOCALE_NAMES, type Locale } from "@/i18n";
import { useT } from "@/i18n/client";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { signInHref } from "@/lib/door";
import { cx } from "@/lib/format";

/**
 * A button that opens a menu, as the keyboard expects one: the arrows move through it,
 * Home and End jump, Escape closes it and gives the focus back to the button.
 */
function Popover({
  label,
  button,
  children,
}: {
  label: string;
  button: ReactNode;
  children: (close: (refocus?: boolean) => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();
  // where the focus goes when the menu opens: the first item, or the last after ArrowUp
  const enter = useRef<"first" | "last">("first");

  const items = () => Array.from(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []);
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const all = items();
    const chosen = all.find((item) => item.getAttribute("aria-checked") === "true");
    (enter.current === "last" ? all.at(-1) : (chosen ?? all[0]))?.focus();
    const away = (event: PointerEvent) => !wrapper.current?.contains(event.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const onTriggerKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    enter.current = event.key === "ArrowUp" ? "last" : "first";
    setOpen(true);
  };
  const onMenuKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const go = (index: number) => {
      event.preventDefault();
      all[(index + all.length) % all.length]?.focus();
    };
    if (event.key === "ArrowDown") go(at + 1);
    else if (event.key === "ArrowUp") go(at - 1);
    else if (event.key === "Home") go(0);
    else if (event.key === "End") go(all.length - 1);
    else if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Tab") setOpen(false);
  };

  return (
    <div className="relative" ref={wrapper}>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={label}
        onClick={() => {
          enter.current = "first";
          setOpen((value) => !value);
        }}
        onKeyDown={onTriggerKey}
        className="flex h-10 items-center gap-1 px-2 text-sm font-semibold hover:bg-line"
      >
        {button}
      </button>
      {open && (
        <div ref={menu} id={id} role="menu" aria-label={label} className="menu end-0" onKeyDown={onMenuKey}>
          {children(close)}
        </div>
      )}
    </div>
  );
}

/** The phone menu. A dialog, so the browser holds the focus inside it and Escape closes it. */
function Drawer({
  open,
  onClose,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="drawer"
      aria-label={label}
      onClose={onClose}
      onClick={(event) => event.target === ref.current && onClose()}
    >
      {children}
    </dialog>
  );
}

export function Header() {
  const { t, locale } = useT();
  const { user, signOut, has } = useAuth();
  const { theme, setTheme } = useTheme();
  const path = usePathname();
  const router = useRouter();
  const missing = useMissing();
  const [drawer, setDrawer] = useState(false);
  useEffect(() => setDrawer(false), [path]);
  // the drawer belongs to narrow screens: a window widened past them leaves it behind
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 64rem)");
    const shut = () => wide.matches && setDrawer(false);
    wide.addEventListener("change", shut);
    return () => wide.removeEventListener("change", shut);
  }, []);
  // signing in from a page comes back to it; the landing page and a missing page are nowhere to come back to
  const back = path && path !== "/" && !missing ? path : "";
  useEffect(() => {
    document.body.style.overflow = drawer ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawer]);

  const links = [
    { href: "/crafts", label: t("nav.atlas") },
    { href: "/films", label: t("nav.films") },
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
                "relative whitespace-nowrap px-3 py-2 text-ui font-medium hover:text-envtext",
                active(l.href) &&
                  "text-envtext after:absolute after:inset-x-3 after:-bottom-[13px] after:h-[3px] after:bg-envtext",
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
                {/* between a tablet and a wide screen, the pages need the room */}
                <span className="hidden sm:inline lg:hidden xl:inline">{LOCALE_NAMES[locale]}</span>
              </>
            }
          >
            {() =>
              LOCALES.map((code) => (
                <button
                  key={code}
                  type="button"
                  role="menuitemradio"
                  aria-checked={code === locale}
                  tabIndex={-1}
                  lang={code}
                  onClick={() => chooseLocale(code)}
                  className="menu-item"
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
            className="flex h-10 w-10 items-center justify-center hover:bg-line"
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
                      <Link
                        key={l.href}
                        role="menuitem"
                        tabIndex={-1}
                        href={l.href}
                        onClick={() => close(false)}
                        className="menu-item"
                      >
                        {l.label}
                      </Link>
                    ))}
                    <div className="rule my-1" />
                    <button type="button" role="menuitem" tabIndex={-1} onClick={leave} className="menu-item">
                      <LogOut size={15} aria-hidden="true" />
                      {t("nav.signOut")}
                    </button>
                  </>
                )}
              </Popover>
            </div>
          ) : (
            <div className="hidden items-center gap-2 lg:flex">
              <Link
                href={signInHref(back)}
                className="whitespace-nowrap px-3 py-2 text-ui font-semibold hover:underline"
              >
                {t("nav.signIn")}
              </Link>
              <Link href={signInHref(back, "register")} className="btn btn-sm">
                {t("nav.register")}
              </Link>
            </div>
          )}
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center hover:bg-line lg:hidden"
            aria-label={t("nav.menu")}
            aria-haspopup="dialog"
            aria-expanded={drawer}
            onClick={() => setDrawer(true)}
          >
            <MenuIcon size={22} aria-hidden="true" />
          </button>
        </div>
      </div>

      <Drawer open={drawer} onClose={() => setDrawer(false)} label={t("nav.menu")}>
        <div className="flex min-h-full flex-col p-5">
          <div className="flex items-center justify-between">
            <Logo compact />
            <button
              type="button"
              className="flex h-10 w-10 items-center justify-center hover:bg-line"
              aria-label={t("nav.close")}
              onClick={() => setDrawer(false)}
            >
              <X size={22} aria-hidden="true" />
            </button>
          </div>
          <nav aria-label={t("nav.menu")} className="mt-6 flex flex-col">
            {[...links, ...mine].map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active(l.href) ? "page" : undefined}
                onClick={() => setDrawer(false)}
                className={cx("border-b border-line py-3 text-lg font-medium", active(l.href) && "text-envtext")}
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="mt-6 flex flex-col gap-3">
            {user ? (
              <button type="button" onClick={leave} className="btn btn-ghost">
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
      </Drawer>
    </header>
  );
}

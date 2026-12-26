"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Check, Copy, Download, TriangleAlert } from "lucide-react";
import { PasswordField, useProblem } from "@/components/door/fields";
import { Field, Problem } from "@/components/form";
import { useToast } from "@/components/Providers";
import { Part } from "@/components/space/Part";
import { Notice } from "@/components/ui";
import { LOCALES, LOCALE_NAMES, type Locale } from "@/i18n";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { NAME_MIN, PASSWORD_MIN } from "@/lib/door";
import { formatDate } from "@/lib/format";
import { BIO_MAX, device, interestsFrom, type Profile, type SessionRow } from "@/lib/space";

type Saved = (next: Profile) => void;

/**
 * Everything a person can see and change about their own account. Each part saves on its own:
 * a switch is sent the moment it is flipped, a form when its button is pressed.
 * `mail` says whether this install can send mail at all.
 */
export function ProfileSpace({ initial, sessions, mail }: { initial: Profile; sessions: SessionRow[]; mail: boolean }) {
  const { t } = useT();
  const [profile, setProfile] = useState(initial);
  return (
    <>
      <Part id="you" title={t("space.profile.you")}>
        <About profile={profile} onSaved={setProfile} mail={mail} />
      </Part>
      <Part id="public" title={t("space.profile.public.title")} note={<p>{t("space.profile.public.body")}</p>}>
        <PublicPage profile={profile} onSaved={setProfile} />
      </Part>
      <Part id="models" title={t("space.profile.ai.title")}>
        <Models profile={profile} onSaved={setProfile} />
      </Part>
      <Part id="security" title={t("space.profile.security.title")}>
        <Password demo={profile.is_demo} />
        <Devices initial={sessions} />
      </Part>
      <Part id="data" title={t("space.profile.data.title")}>
        <Data demo={profile.is_demo} />
      </Part>
    </>
  );
}

// ---------------------------------------------------------------------- about

function About({ profile, onSaved, mail }: { profile: Profile; onSaved: Saved; mail: boolean }) {
  const { t, locale } = useT();
  const toast = useToast();
  const say = useProblem();
  const { refresh } = useAuth();
  const [name, setName] = useState(profile.full_name);
  const [language, setLanguage] = useState<Locale>(profile.language);
  const [region, setRegion] = useState(profile.region);
  const [bio, setBio] = useState(profile.bio);
  const [interests, setInterests] = useState(profile.interests.join(", "));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [nameError, setNameError] = useState("");
  const [asked, setAsked] = useState<"idle" | "busy" | "sent">("idle");

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setProblem("");
    if (name.trim().length < NAME_MIN) return setNameError(t("auth.error.name"));
    setNameError("");
    setBusy(true);
    try {
      const saved = await api.patch<Profile>("/users/me/profile", {
        full_name: name.trim(),
        language,
        region: region.trim(),
        bio: bio.trim(),
        interests: interestsFrom(interests),
      });
      onSaved(saved);
      setInterests(saved.interests.join(", "));
      if (saved.language !== locale) {
        // the whole site changes language, so the page is read again in the new one
        document.cookie = `athar_locale=${saved.language}; path=/; max-age=31536000; samesite=lax`;
        window.location.reload();
        return;
      }
      await refresh(); // the header shows the name
      toast(t("space.profile.saved"));
    } catch (error) {
      setProblem(say(error));
    } finally {
      setBusy(false);
    }
  };
  const resend = async () => {
    setAsked("busy");
    try {
      await api.post("/auth/resend-verification");
      setAsked("sent");
    } catch (error) {
      setAsked("idle");
      toast(say(error), "warn");
    }
  };

  return (
    <form onSubmit={save} noValidate className="max-w-[38rem] space-y-5">
      {profile.is_demo && <Notice>{t("space.profile.demo")}</Notice>}
      <Field id="name" label={t("auth.field.name")} help={t("auth.field.nameHelp")} error={nameError}>
        <input
          id="name"
          className="field"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          maxLength={120}
          required
          dir="auto"
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? "name-error" : "name-help"}
        />
      </Field>

      <div>
        <p className="label">{t("auth.field.email")}</p>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <bdi dir="ltr" className="font-medium">
            {profile.email}
          </bdi>
          <span className="inline-flex items-center gap-1.5 text-sm">
            {profile.email_verified ? (
              <Check size={15} aria-hidden="true" />
            ) : (
              <TriangleAlert size={15} aria-hidden="true" />
            )}
            {t(profile.email_verified ? "space.profile.emailVerified" : "space.profile.emailUnverified")}
          </span>
        </p>
        {!profile.email_verified && (
          <p className="mt-2 text-sm" role="status">
            {asked === "sent" ? (
              t(mail ? "auth.verify.sentAgain" : "auth.verify.sentAgainNoMail")
            ) : (
              <button
                type="button"
                className="font-medium underline underline-offset-4 disabled:opacity-60"
                disabled={asked === "busy"}
                onClick={resend}
              >
                {t("space.profile.resend")}
              </button>
            )}
          </p>
        )}
      </div>

      <Field id="language" label={t("space.profile.language")}>
        <select
          id="language"
          className="field"
          value={language}
          onChange={(e) => setLanguage(e.target.value as Locale)}
        >
          {LOCALES.map((code) => (
            <option key={code} value={code} lang={code}>
              {LOCALE_NAMES[code]}
            </option>
          ))}
        </select>
      </Field>

      <Field id="region" label={t("space.profile.region")} help={t("space.profile.regionHelp")}>
        <input
          id="region"
          className="field"
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          maxLength={120}
          autoComplete="address-level1"
          aria-describedby="region-help"
          dir="auto"
        />
      </Field>

      <Field
        id="bio"
        label={t("space.profile.bio")}
        help={<span className="tabular-nums">{t("space.profile.bioLeft", { n: BIO_MAX - bio.length })}</span>}
      >
        <textarea
          id="bio"
          className="field"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={BIO_MAX}
          rows={4}
          aria-describedby="bio-help"
          dir="auto"
        />
      </Field>

      <Field id="interests" label={t("space.profile.interests")} help={t("space.profile.interestsHelp")}>
        <input
          id="interests"
          className="field"
          value={interests}
          onChange={(e) => setInterests(e.target.value)}
          aria-describedby="interests-help"
          dir="auto"
        />
      </Field>

      <Problem id="about-problem">{problem}</Problem>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <button className="btn btn-env" aria-disabled={busy || undefined}>
          {busy ? t("space.profile.saving") : t("action.save")}
        </button>
        <p className="text-sm text-muted">
          {t("space.profile.since", { date: formatDate(profile.created_at, locale) })}
        </p>
      </div>
    </form>
  );
}

// -------------------------------------------------------------------- switches

/** A choice that is saved the moment it is made. It goes back by itself when the server does not take it. */
function Switch({
  id,
  checked,
  busy,
  onChange,
  label,
  help,
}: {
  id: string;
  checked: boolean;
  busy: boolean;
  onChange: (value: boolean) => void;
  label: string;
  help?: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <input
        id={id}
        type="checkbox"
        className="mt-1.5 h-4 w-4 shrink-0 accent-[var(--env-accent)]"
        checked={checked}
        disabled={busy}
        onChange={(e) => onChange(e.target.checked)}
        aria-describedby={help ? `${id}-help` : undefined}
      />
      <div className="min-w-0">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        {help && (
          <div id={`${id}-help`} className="mt-1 text-[0.95rem] text-muted">
            {help}
          </div>
        )}
      </div>
    </div>
  );
}

/** Sends one choice, and gives back what the server now holds. */
function useChoice(profile: Profile, onSaved: Saved) {
  const { t } = useT();
  const toast = useToast();
  const say = useProblem();
  const [busy, setBusy] = useState<string | null>(null);
  const choose = async (
    key: "portfolio_public" | "consent_ai_processing" | "consent_training_data",
    value: boolean,
    done: string,
  ) => {
    onSaved({ ...profile, [key]: value });
    setBusy(key);
    try {
      onSaved(await api.patch<Profile>("/users/me/profile", { [key]: value }));
      toast(done);
    } catch (error) {
      onSaved({ ...profile, [key]: !value });
      toast(say(error), "warn");
    } finally {
      setBusy(null);
    }
  };
  return { busy, choose, t };
}

function PublicPage({ profile, onSaved }: { profile: Profile; onSaved: Saved }) {
  const { busy, choose, t } = useChoice(profile, onSaved);
  const toast = useToast();
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const path = profile.portfolio_slug ? `/portfolio/${profile.portfolio_slug}` : null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${origin}${path}`);
      toast(t("action.copied"));
    } catch {
      toast(t("state.failed"), "warn");
    }
  };
  return (
    <div className="max-w-[38rem] space-y-5">
      <Switch
        id="portfolio-public"
        checked={profile.portfolio_public}
        busy={busy === "portfolio_public"}
        label={t("space.profile.public.toggle")}
        onChange={(value) =>
          choose("portfolio_public", value, t(value ? "space.profile.public.on" : "space.profile.public.off"))
        }
      />
      {profile.portfolio_public && path && (
        <div>
          <p className="label">{t("space.profile.public.address")}</p>
          <div className="flex flex-wrap items-center gap-3">
            <bdi dir="ltr" className="min-w-0 break-all border border-line bg-[var(--raise)] px-3 py-2 text-sm">
              {origin}
              {path}
            </bdi>
            <button type="button" className="btn btn-ghost btn-sm" onClick={copy}>
              <Copy size={15} aria-hidden="true" />
              {t("action.copy")}
            </button>
            <Link href={path} className="btn btn-ghost btn-sm">
              {t("space.profile.public.open")}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function Models({ profile, onSaved }: { profile: Profile; onSaved: Saved }) {
  const { busy, choose, t } = useChoice(profile, onSaved);
  return (
    <div className="max-w-[38rem] space-y-6">
      <Switch
        id="consent-mentor"
        checked={profile.consent_ai_processing}
        busy={busy === "consent_ai_processing"}
        label={t("space.profile.ai.mentor")}
        onChange={(value) => choose("consent_ai_processing", value, t("space.profile.ai.saved"))}
        help={
          <>
            <p>{t("space.profile.ai.mentorHelp")}</p>
            {!profile.mentor_uses_model && (
              <p className="mt-2 border-s-2 border-line ps-3">{t("space.profile.ai.noModel")}</p>
            )}
          </>
        }
      />
      <Switch
        id="consent-training"
        checked={profile.consent_training_data}
        busy={busy === "consent_training_data"}
        label={t("space.profile.ai.training")}
        onChange={(value) => choose("consent_training_data", value, t("space.profile.ai.saved"))}
        help={<p>{t("space.profile.ai.trainingHelp")}</p>}
      />
    </div>
  );
}

// ------------------------------------------------------------------- security

function Password({ demo }: { demo: boolean }) {
  const { t } = useT();
  const toast = useToast();
  const say = useProblem();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  if (demo)
    return (
      <div className="max-w-[38rem]">
        <Notice>{t("space.profile.security.demo")}</Notice>
      </div>
    );
  const change = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (next.length < PASSWORD_MIN) return setProblem(t("space.profile.security.short"));
    if (next === current) return setProblem(t("space.profile.security.same"));
    setProblem("");
    setBusy(true);
    try {
      await api.post("/auth/change-password", { current_password: current, new_password: next });
      setCurrent("");
      setNext("");
      toast(t("space.profile.security.changed"));
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      setProblem(
        status === 400
          ? t("space.profile.security.wrong")
          : status === 403
            ? t("space.profile.security.demo")
            : status === 422
              ? t("space.profile.security.short")
              : say(error),
      );
      if (status === 400) document.getElementById("current-password")?.focus(); // the one thing to type again
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={change} noValidate className="max-w-[38rem] space-y-5">
      <PasswordField
        id="current-password"
        label={t("space.profile.security.current")}
        value={current}
        onChange={setCurrent}
      />
      <PasswordField id="new-password" label={t("space.profile.security.next")} value={next} onChange={setNext} fresh />
      <Problem id="password-problem">{problem}</Problem>
      {/* checking a password takes a second or two on purpose: the button says so, and keeps the focus meanwhile */}
      <button className="btn" disabled={!current || !next} aria-disabled={busy || undefined}>
        {busy ? t("auth.reset.busy") : t("space.profile.security.change")}
      </button>
    </form>
  );
}

function Devices({ initial }: { initial: SessionRow[] }) {
  const { t, locale } = useT();
  const toast = useToast();
  const say = useProblem();
  const [rows, setRows] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const out = async (row: SessionRow) => {
    setBusy(row.id);
    try {
      await api.del(`/auth/sessions/${row.id}`);
      setRows((all) => all.filter((other) => other.id !== row.id));
      toast(t("space.profile.security.signedOut"));
      list.current?.focus();
    } catch (error) {
      toast(say(error), "warn");
    } finally {
      setBusy(null);
    }
  };
  // this device first, then the newest
  const ordered = [...rows].sort((a, b) => Number(b.current) - Number(a.current));
  return (
    <div className="mt-10 max-w-[38rem]">
      <h3 className="text-lg">{t("space.profile.security.devices")}</h3>
      <ul ref={list} tabIndex={-1} className="mt-3 divide-y divide-[var(--line)] border-y border-line outline-none">
        {ordered.map((row) => {
          const { browser, system } = device(row.user_agent);
          const name =
            browser && system
              ? t("space.profile.security.on", { browser, system })
              : browser || system || t("space.profile.security.unknown");
          return (
            <li key={row.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{name}</p>
                <p className="text-sm text-muted">
                  {t("space.profile.security.since", { date: formatDate(row.created_at, locale, true) })}
                </p>
              </div>
              {row.current ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium">
                  <Check size={15} aria-hidden="true" />
                  {t("space.profile.security.thisOne")}
                </span>
              ) : (
                <button
                  type="button"
                  className="text-sm font-medium underline underline-offset-4 disabled:opacity-60"
                  disabled={busy === row.id}
                  onClick={() => out(row)}
                >
                  {t("space.profile.security.signOut")}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ----------------------------------------------------------------------- data

function Data({ demo }: { demo: boolean }) {
  const { t } = useT();
  const toast = useToast();
  const say = useProblem();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState("");

  const download = async () => {
    setBusy(true);
    try {
      const everything = await api.get<unknown>("/users/me/export");
      const url = URL.createObjectURL(new Blob([JSON.stringify(everything, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `athar-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast(t("space.profile.data.exported"));
    } catch (error) {
      toast(say(error), "warn");
    } finally {
      setBusy(false);
    }
  };
  const remove = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setProblem("");
    setBusy(true);
    try {
      await api.del("/users/me", { password });
      toast(t("space.profile.data.gone"));
      window.location.assign("/"); // the whole site is read again: nobody is signed in any more
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      setProblem(
        status === 400 ? t("space.profile.data.wrong") : status === 403 ? t("space.profile.data.demo") : say(error),
      );
      if (status === 400) document.getElementById("delete-password")?.focus();
      setBusy(false);
    }
  };

  return (
    <div className="max-w-[38rem] space-y-8">
      <div>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={download}>
          <Download size={16} aria-hidden="true" />
          {t("space.profile.data.export")}
        </button>
        <p className="mt-2 text-[0.95rem] text-muted">{t("space.profile.data.exportHelp")}</p>
      </div>
      <div className="border-t border-line pt-6">
        {demo ? (
          <Notice>{t("space.profile.data.demo")}</Notice>
        ) : !open ? (
          <button
            type="button"
            className="font-medium text-[var(--warn)] underline underline-offset-4"
            onClick={() => setOpen(true)}
          >
            {t("space.profile.data.delete")}
          </button>
        ) : (
          <form onSubmit={remove} noValidate className="space-y-4">
            <p className="font-medium">{t("space.profile.data.delete")}</p>
            <p className="text-[0.95rem] text-muted">{t("space.profile.data.deleteHelp")}</p>
            <PasswordField
              id="delete-password"
              label={t("space.profile.data.confirm")}
              value={password}
              onChange={setPassword}
            />
            <Problem id="delete-problem">{problem}</Problem>
            <div className="flex flex-wrap gap-3">
              <button
                className="btn"
                style={{ background: "var(--warn)", color: "var(--bg)" }}
                disabled={!password}
                aria-disabled={busy || undefined}
              >
                {busy ? t("space.profile.data.busy") : t("space.profile.data.button")}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setOpen(false);
                  setPassword("");
                  setProblem("");
                }}
              >
                {t("action.cancel")}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

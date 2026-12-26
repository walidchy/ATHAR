"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useState, type FormEvent, type ReactNode } from "react";
import { useToast } from "@/components/Providers";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { looksLikeEmail, NAME_MIN, PASSWORD_MIN, signInHref } from "@/lib/door";
import { Field, PasswordField, Problem, useProblem } from "./fields";

/** Puts links inside a translated sentence: "accept the {terms} and the {privacy}". */
function weave(sentence: string, parts: Record<string, ReactNode>): ReactNode[] {
  return sentence.split(/(\{\w+\})/).map((piece, i) => {
    const name = /^\{(\w+)\}$/.exec(piece)?.[1];
    return <Fragment key={i}>{name && name in parts ? parts[name] : piece}</Fragment>;
  });
}

export function RegisterForm({ next, mail }: { next: string; mail: boolean }) {
  const { t, locale } = useT();
  const { refresh } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const problem = useProblem();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [artisan, setArtisan] = useState(false);
  const [wrong, setWrong] = useState<{ name?: string; email?: string; password?: string }>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  /** A field stops being marked as wrong as soon as it is touched again. */
  const edit = (key: "name" | "email" | "password", set: (value: string) => void) => (value: string) => {
    set(value);
    if (wrong[key]) setWrong((marks) => ({ ...marks, [key]: undefined }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const found = {
      name: name.trim().length < NAME_MIN ? t("auth.error.name") : undefined,
      email: looksLikeEmail(email) ? undefined : t("auth.error.email"),
      password: password.length < PASSWORD_MIN ? t("auth.error.short") : undefined,
    };
    setWrong(found);
    const first = (["name", "email", "password"] as const).find((key) => found[key]);
    if (first) {
      setError("");
      form.querySelector<HTMLInputElement>(`#${first}`)?.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.post("/auth/register", {
        full_name: name.trim(),
        email: email.trim(),
        password,
        language: locale,
        is_artisan: artisan,
      });
      await refresh();
      toast(t(mail ? "auth.register.doneMail" : "auth.register.doneNoMail"));
      router.replace(next);
      router.refresh();
    } catch (failure) {
      setError(problem(failure));
      setBusy(false);
      // an address already in use is the one thing the visitor can change here
      if (failure instanceof ApiError && failure.status === 409)
        form.querySelector<HTMLInputElement>("#email")?.focus();
    }
  };

  const link = "font-semibold underline underline-offset-4";
  return (
    <>
      <form
        onSubmit={submit}
        noValidate
        className="space-y-5"
        aria-describedby={error ? "register-problem" : undefined}
      >
        <Field id="name" label={t("auth.field.name")} help={t("auth.field.nameHelp")} error={wrong.name}>
          <input
            id="name"
            name="name"
            className="field"
            autoComplete="name"
            required
            maxLength={120}
            value={name}
            onChange={(e) => edit("name", setName)(e.target.value)}
            aria-invalid={wrong.name ? true : undefined}
            aria-describedby={wrong.name ? "name-error" : "name-help"}
          />
        </Field>
        <Field id="email" label={t("auth.field.email")} error={wrong.email}>
          <input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            dir="ltr"
            className="field"
            required
            maxLength={254}
            value={email}
            onChange={(e) => edit("email", setEmail)(e.target.value)}
            aria-invalid={wrong.email ? true : undefined}
            aria-describedby={wrong.email ? "email-error" : undefined}
          />
        </Field>
        <PasswordField
          id="password"
          label={t("auth.field.password")}
          value={password}
          onChange={edit("password", setPassword)}
          fresh
          error={wrong.password}
        />
        <label className="flex cursor-pointer items-start gap-3 border border-line p-3">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 shrink-0"
            checked={artisan}
            onChange={(e) => setArtisan(e.target.checked)}
            style={{ accentColor: "var(--env-accent)" }}
          />
          <span>
            <span className="block font-semibold">{t("auth.register.artisan")}</span>
            <span className="block text-sm text-muted">{t("auth.register.artisanHelp")}</span>
          </span>
        </label>
        <Problem id="register-problem">{error}</Problem>
        <button className="btn" aria-disabled={busy || undefined}>
          {busy ? t("auth.register.busy") : t("auth.register.submit")}
        </button>
        <p className="text-sm text-muted">
          {weave(t("auth.register.rules"), {
            terms: (
              <Link href="/terms" className={link}>
                {t("auth.register.terms")}
              </Link>
            ),
            privacy: (
              <Link href="/privacy" className={link}>
                {t("auth.register.privacy")}
              </Link>
            ),
          })}
        </p>
      </form>
      <p className="mt-8 border-t border-line pt-5 text-sm">
        <span className="text-muted">{t("auth.register.have")}</span>{" "}
        <Link href={signInHref(next)} className={link}>
          {t("nav.signIn")}
        </Link>
      </p>
    </>
  );
}

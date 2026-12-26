"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { useToast } from "@/components/Providers";
import { Field, Problem } from "@/components/form";
import { useT } from "@/i18n/client";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { looksLikeEmail, signInHref, type DemoAccount } from "@/lib/door";
import type { User } from "@/lib/types";
import { PasswordField, useProblem } from "./fields";

export function LoginForm({ next, demo }: { next: string; demo: DemoAccount[] }) {
  const { t, tx } = useT();
  const { refresh } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const problem = useProblem();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const emailField = useRef<HTMLInputElement>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    if (!looksLikeEmail(email) || !password) {
      setError(t("auth.error.invalid"));
      (looksLikeEmail(email) ? form.querySelector<HTMLInputElement>("#password") : emailField.current)?.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      const user = await api.post<User>("/auth/login", { email: email.trim(), password });
      await refresh();
      toast(t("auth.login.welcome", { name: user.full_name.split(" ")[0] }));
      router.replace(next);
      router.refresh();
    } catch (failure) {
      setError(problem(failure));
      setBusy(false);
      // the place to try again: the password, selected so that typing replaces it
      const field = form.querySelector<HTMLInputElement>("#password");
      field?.focus();
      field?.select();
    }
  };

  return (
    <>
      <form onSubmit={submit} noValidate className="space-y-5" aria-describedby={error ? "login-problem" : undefined}>
        <Field id="email" label={t("auth.field.email")}>
          <input
            ref={emailField}
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            dir="ltr"
            className="field"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <PasswordField id="password" label={t("auth.field.password")} value={password} onChange={setPassword} />
        <Problem id="login-problem">{error}</Problem>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <button className="btn" aria-disabled={busy || undefined}>
            {busy ? t("auth.login.busy") : t("auth.login.submit")}
          </button>
          <Link href="/forgot-password" className="text-sm font-semibold underline-offset-4 hover:underline">
            {t("auth.login.forgot")}
          </Link>
        </div>
      </form>

      <p className="mt-8 border-t border-line pt-5 text-sm">
        <span className="text-muted">{t("auth.login.fresh")}</span>{" "}
        <Link href={signInHref(next, "register")} className="font-semibold underline underline-offset-4">
          {t("auth.login.join")}
        </Link>
      </p>

      {demo.length > 0 && (
        <section className="mt-8 border border-dashed border-line p-4" aria-labelledby="demo-title">
          <h2 id="demo-title" className="eyebrow">
            {t("auth.demo.title")}
          </h2>
          <p className="mt-2 text-sm text-muted">{t("auth.demo.body")}</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {demo.map((account) => (
              <li key={account.email}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 border border-line bg-[var(--raise)] px-3 py-2 text-start text-sm transition-colors hover:border-fg"
                  onClick={() => {
                    setEmail(account.email);
                    setPassword(account.password);
                    setError("");
                  }}
                >
                  <span className="min-w-0">
                    <span className="block font-semibold">
                      {tx(`auth.demo.role.${account.roles[0]}`, account.name)}
                    </span>
                    <span className="block truncate text-xs text-muted" dir="ltr">
                      {account.email}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold uppercase tracking-wider text-muted">
                    {t("auth.demo.use")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

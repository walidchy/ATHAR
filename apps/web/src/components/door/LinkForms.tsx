"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CircleCheck } from "lucide-react";
import { Notice, Spinner } from "@/components/ui";
import { Field, Problem } from "@/components/form";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { looksLikeEmail, PASSWORD_MIN, tokenFromHash } from "@/lib/door";
import { PasswordField, useProblem } from "./fields";

const link = "font-semibold underline underline-offset-4";

/**
 * Reads the single-use token after '#' and takes it out of the address bar, so it does not stay in
 * the history. `undefined` while the page has not looked yet, `null` when there is none.
 *
 * A link opened in a tab that already shows this page only changes what follows '#': the page is
 * not loaded again, so the change itself is listened for.
 */
function useLinkToken(): string | null | undefined {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const read = () => {
      const { hash, pathname, search } = window.location;
      if (!hash) {
        setToken((held) => (held === undefined ? null : held));
        return;
      }
      // `null` lets the router take the new address as its own, so a later refresh cannot bring the token back
      window.history.replaceState(null, "", pathname + search);
      setToken(tokenFromHash(hash));
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  return token;
}

/** Asks for the link that lets a visitor choose a new password. */
export function ForgotForm({ mail }: { mail: boolean }) {
  const { t, locale } = useT();
  const problem = useProblem();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    if (!looksLikeEmail(email)) {
      setError(t("auth.error.email"));
      event.currentTarget.querySelector<HTMLInputElement>("#email")?.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.post("/auth/forgot-password", { email: email.trim(), language: locale });
      setSent(true);
    } catch (failure) {
      setError(problem(failure));
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div className="space-y-6">
        <Notice tone={mail ? "ok" : "info"}>{t(mail ? "auth.forgot.sent" : "auth.forgot.sentNoMail")}</Notice>
        <Link href="/login" className={link}>
          {t("auth.forgot.back")}
        </Link>
      </div>
    );
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-5" aria-describedby={error ? "forgot-problem" : undefined}>
      <Field id="email" label={t("auth.field.email")}>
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
          onChange={(e) => setEmail(e.target.value)}
        />
      </Field>
      <Problem id="forgot-problem">{error}</Problem>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <button className="btn" aria-disabled={busy || undefined}>
          {busy ? t("auth.forgot.busy") : t("auth.forgot.submit")}
        </button>
        <Link href="/login" className="text-sm font-semibold underline-offset-4 hover:underline">
          {t("auth.forgot.back")}
        </Link>
      </div>
    </form>
  );
}

/** Opens from the link in the message: the new password is sent with the token the link carried. */
export function ResetForm() {
  const { t } = useT();
  const token = useLinkToken();
  if (token === undefined) return <Spinner label={t("state.loading")} />;
  if (token === null) {
    return (
      <div className="space-y-6">
        <Notice tone="warn">{t("auth.reset.noToken")}</Notice>
        <Link href="/forgot-password" className="btn">
          {t("auth.reset.again")}
        </Link>
      </div>
    );
  }
  // a second link opened in the same tab starts from a clean form
  return <NewPassword key={token} token={token} />;
}

function NewPassword({ token }: { token: string }) {
  const { t } = useT();
  const { signOut } = useAuth();
  const problem = useProblem();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [dead, setDead] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    if (password.length < PASSWORD_MIN) {
      setError(t("auth.error.short"));
      event.currentTarget.querySelector<HTMLInputElement>("#password")?.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.post("/auth/reset-password", { token, password });
      // the server has just closed every session of this account, this one included
      await signOut();
      setDone(true);
    } catch (failure) {
      setError(problem(failure));
      setDead(failure instanceof ApiError && failure.status === 400);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="space-y-6">
        <Notice tone="ok">{t("auth.reset.done")}</Notice>
        <Link href="/login" className="btn">
          {t("nav.signIn")}
        </Link>
      </div>
    );
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-5" aria-describedby={error ? "reset-problem" : undefined}>
      <PasswordField id="password" label={t("auth.field.newPassword")} value={password} onChange={setPassword} fresh />
      <Problem id="reset-problem">{error}</Problem>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <button className="btn" aria-disabled={busy || undefined}>
          {busy ? t("auth.reset.busy") : t("auth.reset.submit")}
        </button>
        {dead && (
          <Link href="/forgot-password" className={link}>
            {t("auth.reset.again")}
          </Link>
        )}
      </div>
    </form>
  );
}

/** Opens from the link sent at registration and confirms the address it was sent to. */
export function VerifyEmail({ mail }: { mail: boolean }) {
  const { t } = useT();
  const { user, refresh } = useAuth();
  const problem = useProblem();
  const token = useLinkToken();
  const sent = useRef<string | null>(null);
  const [state, setState] = useState<"idle" | "working" | "done" | "failed">("idle");
  const [error, setError] = useState("");
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // a link works once: it is sent once, however many times this effect runs
    if (!token || sent.current === token) return;
    sent.current = token;
    setState("working");
    setError("");
    api.post("/auth/verify-email", { token }).then(
      async () => {
        await refresh();
        setState("done");
      },
      (failure) => {
        setError(problem(failure));
        setState("failed");
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const again = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await api.post("/auth/resend-verification");
      setResent(true);
      setError("");
    } catch (failure) {
      setError(problem(failure));
    } finally {
      setBusy(false);
    }
  };

  if (token === undefined || state === "working")
    return <Spinner label={t(state === "working" ? "auth.verify.working" : "state.loading")} />;

  // a link opened twice fails the second time, and the address is confirmed all the same
  if (state === "done" || user?.email_verified) {
    return (
      <div className="space-y-6">
        <p className="flex items-center gap-3 text-lg font-semibold">
          <CircleCheck size={26} aria-hidden="true" className="shrink-0 text-[var(--ok)]" />
          {t(state === "done" ? "auth.verify.done" : "auth.verify.already")}
        </p>
        <Link href="/" className="btn">
          {t("auth.verify.onward")}
        </Link>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      {state === "failed" ? (
        <Problem id="verify-problem">{error}</Problem>
      ) : (
        <Notice>{t("auth.verify.noToken")}</Notice>
      )}
      {resent && (
        <Notice tone={mail ? "ok" : "info"}>{t(mail ? "auth.verify.sentAgain" : "auth.verify.sentAgainNoMail")}</Notice>
      )}
      {state !== "failed" && error && <Problem id="verify-problem">{error}</Problem>}
      {user ? (
        !resent && (
          <button type="button" className="btn" onClick={again} aria-disabled={busy || undefined}>
            {t("auth.verify.again")}
          </button>
        )
      ) : (
        <p className="text-sm">
          <Link href="/login?next=/verify-email" className={link}>
            {t("auth.verify.needSignIn")}
          </Link>
        </p>
      )}
    </div>
  );
}

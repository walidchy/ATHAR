"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { AtharLogo } from "@/components/brand/AtharLogo";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = await login(email, password);
      if (user.roles.includes("admin") || user.roles.includes("reviewer")) {
        router.push("/admin");
      } else {
        router.push("/dashboard");
      }
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : t("auth_login_error"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="athar-pattern-bg mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="athar-card p-8 space-y-6">
        <div className="flex flex-col items-center text-center gap-2">
          <AtharLogo size={40} />
          <h1 className="text-2xl font-bold pt-2">{t("auth_login_title")}</h1>
          <p className="text-xs text-[var(--athar-ink-muted)]">
            {t("auth_login_description")}
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded-md border border-[var(--athar-danger)]/40 bg-[var(--athar-danger)]/10 p-3 text-xs text-[var(--athar-danger)]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="email" className="text-xs font-medium">{t("auth_email")}</label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border border-[var(--athar-border-strong)] bg-[var(--athar-bg)] px-3 py-2 text-sm"
              placeholder={t("auth_email_placeholder")}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="password" className="text-xs font-medium">{t("auth_password")}</label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border border-[var(--athar-border-strong)] bg-[var(--athar-bg)] px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="athar-btn-primary w-full rounded-md py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            {loading ? t("auth_signing_in") : t("auth_sign_in")}
          </button>
        </form>

        {process.env.NODE_ENV === "development" && (
          <div className="rounded-md bg-[var(--athar-surface-muted)] p-3 text-[11px] text-[var(--athar-ink-muted)] space-y-1">
            <p className="font-semibold text-[var(--athar-ink)]">{t("auth_demo_accounts")}</p>
            <p>{t("auth_demo_learner")} <code>learner@athar.example</code> / <code>AtharLearn!2026</code></p>
            <p>{t("auth_demo_reviewer")} <code>reviewer@athar.example</code> / <code>AtharReview!2026</code></p>
            <p>{t("auth_demo_admin")} <code>admin@athar.example</code> / <code>AtharAdmin!2026</code></p>
          </div>
        )}

        <p className="text-center text-xs text-[var(--athar-ink-muted)]">
          {t("auth_new_to_athar")}{" "}
          <Link href="/register" className="font-semibold text-[var(--athar-atlas)] hover:underline">
            {t("auth_create_account")}
          </Link>
        </p>
      </div>
    </div>
  );
}

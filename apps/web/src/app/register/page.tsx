"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { AtharLogo } from "@/components/brand/AtharLogo";

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [lang, setLang] = useState("en");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await register(email, password, fullName, lang);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="athar-pattern-bg mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="athar-card p-8 space-y-6">
        <div className="flex flex-col items-center text-center gap-2">
          <AtharLogo size={40} />
          <h1 className="text-2xl font-bold pt-2">Create your learner profile</h1>
          <p className="text-xs text-[var(--athar-ink-muted)]">
            Track skills, save Zellige & Woodworking projects, and study with source-grounded AI.
          </p>
        </div>

        {error && (
          <div className="rounded-md border border-[var(--athar-danger)]/40 bg-[var(--athar-danger)]/10 p-3 text-xs text-[var(--athar-danger)]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="name" className="text-xs font-medium">Full Name</label>
            <input
              id="name"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-md border border-[var(--athar-border-strong)] bg-[var(--athar-bg)] px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="email" className="text-xs font-medium">Email</label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border border-[var(--athar-border-strong)] bg-[var(--athar-bg)] px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="password" className="text-xs font-medium">Password (min 8 chars)</label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border border-[var(--athar-border-strong)] bg-[var(--athar-bg)] px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="lang" className="text-xs font-medium">Preferred Language</label>
            <select
              id="lang"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              className="w-full rounded-md border border-[var(--athar-border-strong)] bg-[var(--athar-bg)] px-3 py-2 text-sm"
            >
              <option value="en">English</option>
              <option value="fr">Français</option>
              <option value="ar">العربية (Arabic)</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="athar-btn-primary w-full rounded-md py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            {loading ? "Creating account..." : "Create Account"}
          </button>
        </form>

        <p className="text-center text-xs text-[var(--athar-ink-muted)]">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-[var(--athar-atlas)] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

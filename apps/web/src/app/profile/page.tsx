"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function ProfilePage() {
  const { user, loading } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!user) return;
    apiFetch("/users/me/profile").then(setProfile).catch(() => {});
  }, [user]);

  const exportData = async () => {
    const data = await apiFetch("/users/me/export");
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "athar-my-data.json";
    a.click();
    URL.revokeObjectURL(url);
    setMsg("Personal data exported.");
  };

  if (loading) return <div className="mx-auto max-w-3xl px-4 py-16 text-sm">Loading...</div>;
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold">Sign in to manage your profile</h1>
        <Link href="/login" className="athar-btn-primary inline-block rounded-md px-5 py-2.5 text-sm">Sign in</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-6">
      <h1 className="text-3xl font-bold">Profile & Privacy</h1>
      <div className="athar-card p-6 space-y-3 text-sm">
        <p><strong>Name:</strong> {user.full_name}</p>
        <p><strong>Email:</strong> {user.email}</p>
        <p><strong>Roles:</strong> {user.roles.join(", ")}</p>
        <p><strong>Language:</strong> {user.preferred_language.toUpperCase()}</p>
        {profile && (
          <p className="text-xs text-[var(--athar-ink-muted)]">
            Training data opt-in consent: <strong>{profile.consent_training_data ? "Enabled" : "Disabled (default)"}</strong>
          </p>
        )}
      </div>
      <div className="athar-card p-6 space-y-3">
        <h2 className="font-bold text-sm">Data Portability (Law 09-08 Awareness)</h2>
        <p className="text-xs text-[var(--athar-ink-muted)]">Download all your enrollments, notes, bookmarks, skills, and saved workshop designs as JSON.</p>
        <button onClick={exportData} className="athar-btn-outline inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold">
          <Download className="h-3.5 w-3.5" /> Export My Data
        </button>
        {msg && <p className="text-xs text-[var(--athar-atlas)]">{msg}</p>}
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

interface UserProfile {
  bio: string;
  region: string;
  interests: unknown[];
  learning_goals: unknown[];
  portfolio_public: boolean;
  consent_ai_processing: boolean;
  consent_training_data: boolean;
}

interface UserDataExport {
  user: {
    id: string;
    email: string;
    full_name: string;
    preferred_language: string;
    created_at: string;
  };
  enrollments: { course_id: string; progress_percent: number }[];
  lesson_progress: { lesson_id: string; completed: boolean }[];
  skills: { skill_id: string; status: string; mastery_score: number }[];
  notes: { lesson_id: string; content: string }[];
  bookmarks: { item_type: string; item_id: string; title: string }[];
  projects: { id: string; title: string; simulation_slug: string }[];
  achievements: { code: string; title: string }[];
}

export default function ProfilePage() {
  const { user, loading: authLoading } = useAuth();
  const { t } = useI18n();
  const userId = user?.id;
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState<{ message: string } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    let active = true;
    if (!userId) {
      setProfile(null);
      setProfileLoading(false);
      return () => {
        active = false;
      };
    }

    setProfileLoading(true);
    setProfile(null);
    setProfileError(null);
    apiFetch<UserProfile>("/users/me/profile")
      .then((result) => {
        if (active) setProfile(result);
      })
      .catch((error: unknown) => {
        if (active) setProfileError({ message: error instanceof Error ? error.message : "" });
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId]);

  const exportData = async () => {
    setExporting(true);
    setExportNotice(null);
    let objectUrl = "";
    try {
      const data = await apiFetch<UserDataExport>("/users/me/export");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = "athar-my-data.json";
      document.body.appendChild(anchor);
      try {
        anchor.click();
      } finally {
        anchor.remove();
      }
      setExportNotice({ type: "success", message: t("profile_export_success") });
    } catch (error: unknown) {
      const message = error instanceof Error && error.message ? error.message : t("profile_export_error");
      setExportNotice({ type: "error", message });
    } finally {
      if (objectUrl) window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      setExporting(false);
    }
  };

  if (authLoading) {
    return <div className="mx-auto max-w-3xl px-4 py-16 text-sm">{t("profile_loading")}</div>;
  }
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold">{t("profile_sign_in_title")}</h1>
        <Link href="/login" className="athar-btn-primary inline-block rounded-md px-5 py-2.5 text-sm">
          {t("profile_sign_in")}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-6">
      <h1 className="text-3xl font-bold">{t("profile_title")}</h1>
      <div className="athar-card p-6 space-y-3 text-sm">
        <p><strong>{t("profile_name")}</strong> {user.full_name}</p>
        <p><strong>{t("profile_email")}</strong> {user.email}</p>
        <p><strong>{t("profile_roles")}</strong> {user.roles.join(", ")}</p>
        <p><strong>{t("profile_language")}</strong> {user.preferred_language.toUpperCase()}</p>
        {profileLoading && <p role="status" className="text-xs text-[var(--athar-ink-muted)]">{t("profile_details_loading")}</p>}
        {profileError && (
          <p role="alert" className="text-xs text-[var(--athar-danger)]">
            {profileError.message || t("profile_details_error")}
          </p>
        )}
        {profile && (
          <p className="text-xs text-[var(--athar-ink-muted)]">
            {t("profile_training_consent")}{" "}
            <strong>{profile.consent_training_data ? t("profile_enabled") : t("profile_disabled")}</strong>
          </p>
        )}
      </div>
      <div className="athar-card p-6 space-y-3">
        <h2 className="font-bold text-sm">{t("profile_export_title")}</h2>
        <p className="text-xs text-[var(--athar-ink-muted)]">{t("profile_export_description")}</p>
        <button
          onClick={exportData}
          disabled={exporting}
          aria-busy={exporting}
          className="athar-btn-outline inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold disabled:cursor-wait disabled:opacity-60"
        >
          <Download className="h-3.5 w-3.5" />
          {exporting ? t("profile_exporting") : t("profile_export_button")}
        </button>
        {exportNotice && (
          <p
            role={exportNotice.type === "error" ? "alert" : "status"}
            className={`text-xs ${exportNotice.type === "error" ? "text-[var(--athar-danger)]" : "text-[var(--athar-atlas)]"}`}
          >
            {exportNotice.message}
          </p>
        )}
      </div>
    </div>
  );
}

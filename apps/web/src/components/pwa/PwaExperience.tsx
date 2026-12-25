"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";

export function PwaRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) {
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch((error: unknown) => {
      console.error("ATHAR service worker registration failed", error);
    });
  }, []);

  return null;
}

export function PwaOfflineStatus() {
  const { t } = useI18n();
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const updateConnectionStatus = () => setIsOnline(navigator.onLine);
    updateConnectionStatus();
    window.addEventListener("online", updateConnectionStatus);
    window.addEventListener("offline", updateConnectionStatus);

    return () => {
      window.removeEventListener("online", updateConnectionStatus);
      window.removeEventListener("offline", updateConnectionStatus);
    };
  }, []);

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 top-20 z-50 mx-auto max-w-2xl rounded-xl border border-[var(--athar-warning)] bg-[var(--athar-surface)] px-4 py-3 text-sm text-[var(--athar-ink)] shadow-lg"
    >
      {t("offline_notice")}
    </div>
  );
}

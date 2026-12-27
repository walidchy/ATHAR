"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

/** Asks the server for the page again, in place of reloading the whole site. */
export function Retry({ label }: { label: string }) {
  const router = useRouter();
  const [asking, start] = useTransition();
  return (
    <button
      type="button"
      className="btn"
      aria-disabled={asking || undefined}
      onClick={() => {
        if (!asking) start(() => router.refresh());
      }}
    >
      {label}
    </button>
  );
}

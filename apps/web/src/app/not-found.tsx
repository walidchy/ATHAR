import React from "react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center space-y-4">
      <p className="text-xs font-mono text-[var(--athar-terracotta)]">404</p>
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p className="text-sm text-[var(--athar-ink-muted)]">The requested ATHAR route does not exist or has moved.</p>
      <Link href="/" className="athar-btn-primary inline-block rounded-md px-5 py-2.5 text-sm font-semibold">Return Home</Link>
    </div>
  );
}

import React from "react";

export default function ContentPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 space-y-5 text-sm leading-relaxed text-[var(--athar-ink-muted)]">
      <h1 className="text-3xl font-bold text-[var(--athar-ink)]">Content & Source Rights Policy</h1>
      <p>Every knowledge source registered in ATHAR carries an explicit rights status enforced by backend ingestion policy: EMBED_ONLY, AUTHORIZED_TRANSCRIPT, AUTHORIZED_PROCESSING, AUTHORIZED_TRAINING, PUBLIC_DOMAIN, REVIEW_REQUIRED, or RESTRICTED.</p>
      <p>ATHAR prohibits unauthorized downloading of copyrighted videos, scraping restricted transcripts, or fabricating educational citations.</p>
    </div>
  );
}

"use client";

import React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";

const ZelligeStudio = dynamic(() => import("@/components/workshops/zellige/ZelligeStudio"), {
  ssr: false,
  loading: () => <div className="athar-card p-10 text-center text-sm text-[var(--athar-ink-muted)]">Loading Zellige Studio...</div>,
});

const WoodworkingStudio = dynamic(() => import("@/components/workshops/woodworking/WoodworkingStudio"), {
  ssr: false,
  loading: () => <div className="athar-card p-10 text-center text-sm text-[var(--athar-ink-muted)]">Loading Woodworking 3D Studio...</div>,
});

export default function WorkshopDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link href="/workshops" className="inline-flex items-center gap-1 text-xs text-[var(--athar-ink-muted)] hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> All Workshops
          </Link>
          <h1 className="text-3xl font-bold">
            {slug === "zellige-studio"
              ? "Zellige Studio (2D Geometric Workshop)"
              : slug === "woodworking-studio"
              ? "Woodworking Studio (3D Assembly & Measurement)"
              : "Virtual Workshop"}
          </h1>
        </div>
      </div>

      {slug === "zellige-studio" ? (
        <ZelligeStudio />
      ) : slug === "woodworking-studio" ? (
        <WoodworkingStudio />
      ) : (
        <div className="athar-card p-10 text-center text-sm text-[var(--athar-ink-muted)]">
          Workshop not found. Return to <Link href="/workshops" className="underline">Workshops</Link>.
        </div>
      )}
    </div>
  );
}

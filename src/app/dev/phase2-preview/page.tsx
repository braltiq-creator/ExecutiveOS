import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Phase2PreviewClient } from "./Phase2PreviewClient";

/**
 * Development / review preview for Phase 2 immersion instruments.
 * Uses the manufacturing fixture through real analysis — not mock Northline.
 * Unavailable in production builds.
 */
export default function Phase2PreviewPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--eos-canvas,#f4f1eb)] p-8 text-[var(--eos-text-secondary,#4a5568)]">
          Preparing Phase 2 preview…
        </div>
      }
    >
      <Phase2PreviewClient />
    </Suspense>
  );
}

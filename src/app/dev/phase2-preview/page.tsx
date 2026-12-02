import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Phase2PreviewClient } from "./Phase2PreviewClient";

/**
 * Development / review preview for Phase 2 immersion instruments.
 * Uses the manufacturing fixture through real analysis — not mock Northline.
 * Unavailable on Production (VERCEL_ENV=production). Allowed on Vercel Preview
 * so the visual release candidate can be inspected without shipping Apex demos.
 */
export default function Phase2PreviewPage() {
  const isVercelProduction = process.env.VERCEL_ENV === "production";
  const isLocalProductionBuild =
    process.env.NODE_ENV === "production" && !process.env.VERCEL_ENV;
  if (isVercelProduction || isLocalProductionBuild) {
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

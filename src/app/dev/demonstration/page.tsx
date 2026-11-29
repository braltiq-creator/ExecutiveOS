import { Suspense } from "react";
import { notFound } from "next/navigation";
import { DemonstrationClient } from "@/experience/demonstration";

/**
 * Apex Industrial Group demonstration environment.
 * Development / presenter use only — unavailable in production builds.
 * Synthetic data only; no customer org writes.
 */
export default function DemonstrationPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--eos-canvas,#f3f6fa)] p-8 text-[var(--eos-text-secondary,#586b80)]">
          Preparing Apex demonstration environment…
        </div>
      }
    >
      <DemonstrationClient />
    </Suspense>
  );
}

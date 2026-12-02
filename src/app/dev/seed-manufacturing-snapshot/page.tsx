import { notFound } from "next/navigation";
import { SeedManufacturingSnapshotClient } from "./SeedManufacturingSnapshotClient";

/**
 * Development / Preview helper — activates a clearly labelled manufacturing
 * demonstration snapshot and redirects into primary production routes (/today).
 * Unavailable on Production. Not Apex; not a customer surface.
 */
export default function SeedManufacturingSnapshotPage() {
  const isVercelProduction = process.env.VERCEL_ENV === "production";
  const isLocalProductionBuild =
    process.env.NODE_ENV === "production" && !process.env.VERCEL_ENV;
  if (isVercelProduction || isLocalProductionBuild) {
    notFound();
  }

  return <SeedManufacturingSnapshotClient />;
}

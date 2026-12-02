"use client";

import type { MouseEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils/cn";
import {
  DEFAULT_OPERATIONS_MAP_HREF,
  parseOperationsMapHref,
  scrollToOperationsMapSection,
  shouldScrollOperationsMapInPlace,
} from "@/experience/immersion/operations-map-nav";

const INSTRUMENTS = [
  {
    id: "today",
    href: "/today",
    label: "Executive Briefing",
    hint: "What changed · what matters",
  },
  {
    id: "decisions",
    href: "/decisions",
    label: "Decision Intelligence",
    hint: "Evidence · options · record",
  },
  {
    id: "knowledge",
    href: "/knowledge",
    label: "Knowledge",
    hint: "Evidence network",
  },
] as const;

type InstrumentId = (typeof INSTRUMENTS)[number]["id"];

type Props = {
  active: InstrumentId;
  className?: string;
  /** Optional map deep-link shown beside Knowledge when manufacturing map is live. */
  mapHref?: string;
};

/**
 * Production instrument strip — keeps Briefing, Decisions, Knowledge (and Map)
 * feeling like one executive system rather than disconnected apps.
 */
export function ConnectedInstrumentsNav({
  active,
  className,
  mapHref = DEFAULT_OPERATIONS_MAP_HREF,
}: Props) {
  const pathname = usePathname() ?? "";
  const router = useRouter();

  function onOperationsMapClick(event: MouseEvent<HTMLAnchorElement>): void {
    const { hash } = parseOperationsMapHref(mapHref);
    if (!shouldScrollOperationsMapInPlace(pathname, mapHref)) {
      // Cross-route: allow normal navigation to /today#briefing-map.
      return;
    }
    event.preventDefault();
    const scrolled = scrollToOperationsMapSection(hash);
    if (!scrolled) {
      // Section not mounted yet — force a full deep-link navigation.
      router.push(mapHref);
    }
  }

  return (
    <nav
      className={cn(
        "flex flex-wrap items-center gap-2 border-b border-[var(--eos-panel-border,#d8e1ea)] pb-3",
        className,
      )}
      aria-label="Connected executive instruments"
      data-connected-instruments="true"
    >
      {INSTRUMENTS.map((item) => {
        const isActive = item.id === active;
        return (
          <Link
            key={item.id}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "rounded-md border px-3 py-1.5 transition-colors",
              isActive
                ? "border-[var(--eos-blue,#356b9b)] bg-[var(--eos-surface,#fff)] text-[var(--eos-text,#23364b)] shadow-[var(--eos-shadow-1)]"
                : "border-[var(--eos-panel-border,#d8e1ea)] bg-transparent text-[var(--eos-text-secondary,#586b80)] hover:border-[var(--eos-border-strong,#c5d0dc)]",
            )}
            data-instrument={item.id}
            data-active={isActive ? "true" : "false"}
          >
            <span className="block text-[0.78rem] font-medium leading-tight">
              {item.label}
            </span>
            <span className="block text-[0.62rem] text-[var(--eos-text-muted,#8291a3)]">
              {item.hint}
            </span>
          </Link>
        );
      })}
      <Link
        href={mapHref}
        onClick={onOperationsMapClick}
        className="rounded-md border border-[var(--eos-panel-border,#d8e1ea)] px-3 py-1.5 text-[var(--eos-text-secondary,#586b80)] transition-colors hover:border-[var(--eos-border-strong,#c5d0dc)]"
        data-instrument="map"
      >
        <span className="block text-[0.78rem] font-medium leading-tight">
          Operations map
        </span>
        <span className="block text-[0.62rem] text-[var(--eos-text-muted,#8291a3)]">
          Geography · capacity
        </span>
      </Link>
    </nav>
  );
}

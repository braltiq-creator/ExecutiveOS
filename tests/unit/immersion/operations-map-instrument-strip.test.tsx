/**
 * Regression: Operations map instrument strip must scroll when already on /today.
 * @vitest-environment jsdom
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { ConnectedInstrumentsNav } from "@/experience/immersion/ConnectedInstrumentsNav";
import {
  DEFAULT_OPERATIONS_MAP_HREF,
  parseOperationsMapHref,
  scrollToOperationsMapSection,
  shouldScrollOperationsMapInPlace,
} from "@/experience/immersion/operations-map-nav";

const push = vi.fn();
let mockPathname = "/today";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh: vi.fn() }),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(),
}));

describe("operations map instrument strip helpers", () => {
  it("parses the default /today#briefing-map deep link", () => {
    expect(parseOperationsMapHref(DEFAULT_OPERATIONS_MAP_HREF)).toEqual({
      pathname: "/today",
      hash: "briefing-map",
    });
  });

  it("treats /today and /dashboard as in-place scroll targets for the map href", () => {
    expect(
      shouldScrollOperationsMapInPlace("/today", DEFAULT_OPERATIONS_MAP_HREF),
    ).toBe(true);
    expect(
      shouldScrollOperationsMapInPlace(
        "/dashboard",
        DEFAULT_OPERATIONS_MAP_HREF,
      ),
    ).toBe(true);
    expect(
      shouldScrollOperationsMapInPlace(
        "/decisions",
        DEFAULT_OPERATIONS_MAP_HREF,
      ),
    ).toBe(false);
    expect(
      shouldScrollOperationsMapInPlace(
        "/knowledge",
        DEFAULT_OPERATIONS_MAP_HREF,
      ),
    ).toBe(false);
  });
});

describe("ConnectedInstrumentsNav Operations map control", () => {
  beforeEach(() => {
    mockPathname = "/today";
    push.mockReset();
    document.body.innerHTML = "";
  });

  afterEach(() => {
    cleanup();
  });

  it("scrolls to #briefing-map when clicked while already on /today", () => {
    const section = document.createElement("section");
    section.id = "briefing-map";
    const scrollIntoView = vi.fn();
    section.scrollIntoView = scrollIntoView;
    document.body.appendChild(section);

    render(<ConnectedInstrumentsNav active="today" />);

    fireEvent.click(screen.getByRole("link", { name: /Operations map/i }));

    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
    expect(window.location.hash).toBe("#briefing-map");
  });

  it("does not force in-place scroll when navigating from another primary route", () => {
    mockPathname = "/decisions";
    const section = document.createElement("section");
    section.id = "briefing-map";
    const scrollIntoView = vi.fn();
    section.scrollIntoView = scrollIntoView;
    document.body.appendChild(section);

    render(<ConnectedInstrumentsNav active="decisions" />);

    const link = screen.getByRole("link", { name: /Operations map/i });
    expect(link).toHaveAttribute("href", DEFAULT_OPERATIONS_MAP_HREF);

    fireEvent.click(link);

    // Cross-route: default link navigation — no preventDefault scroll helper.
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it("falls back to router.push when the map section is missing on /today", () => {
    render(<ConnectedInstrumentsNav active="today" />);

    fireEvent.click(screen.getByRole("link", { name: /Operations map/i }));

    expect(push).toHaveBeenCalledWith(DEFAULT_OPERATIONS_MAP_HREF);
  });

  it("scrollToOperationsMapSection returns false when the section is absent", () => {
    expect(scrollToOperationsMapSection("briefing-map")).toBe(false);
  });
});

/** Shared Operations Map deep-link helpers for the connected instrument strip. */

export const OPERATIONS_MAP_SECTION_ID = "briefing-map";
export const DEFAULT_OPERATIONS_MAP_HREF = `/today#${OPERATIONS_MAP_SECTION_ID}`;

export function parseOperationsMapHref(mapHref: string): {
  pathname: string;
  hash: string;
} {
  const [pathPart, hashPart] = mapHref.split("#");
  return {
    pathname: pathPart && pathPart.length > 0 ? pathPart : "/today",
    hash: hashPart && hashPart.length > 0 ? hashPart : OPERATIONS_MAP_SECTION_ID,
  };
}

/**
 * True when the map target lives on the current route, so a hash Link alone
 * would not navigate or scroll (same-document hash no-op).
 */
export function shouldScrollOperationsMapInPlace(
  pathname: string,
  mapHref: string,
): boolean {
  const { pathname: targetPath } = parseOperationsMapHref(mapHref);
  if (pathname === targetPath) return true;
  // /dashboard aliases /today in primary nav.
  if (targetPath === "/today" && pathname === "/dashboard") return true;
  return false;
}

/**
 * Scroll the Operations Map section into view and sync the URL hash.
 * Returns false when the section is not in the document.
 */
export function scrollToOperationsMapSection(
  hash: string = OPERATIONS_MAP_SECTION_ID,
): boolean {
  if (typeof document === "undefined") return false;
  const el = document.getElementById(hash);
  if (!el) return false;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  if (typeof history !== "undefined" && typeof history.replaceState === "function") {
    const next = `${window.location.pathname}${window.location.search}#${hash}`;
    history.replaceState(null, "", next);
  }
  return true;
}

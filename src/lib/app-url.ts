/**
 * Canonical public origin for auth redirects and absolute app URLs.
 * Prefer NEXT_PUBLIC_APP_URL in Production; fall back to Vercel host, then local.
 */
export function getAppOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/$/, "");
  }

  const vercelHost = process.env.VERCEL_URL?.trim();
  if (vercelHost) {
    const withProtocol = /^https?:\/\//i.test(vercelHost)
      ? vercelHost
      : `https://${vercelHost}`;
    return withProtocol.replace(/\/$/, "");
  }

  return "http://localhost:3000";
}

/** Email confirmation / magic-link callback for Supabase Auth PKCE. */
export function getAuthEmailRedirectTo(): string {
  return `${getAppOrigin()}/auth/callback`;
}

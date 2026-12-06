import type { User } from "@supabase/supabase-js";

/**
 * Fail-closed verified identity email from Supabase Auth user state.
 * Requires non-empty email and email_confirmed_at.
 */
export function getVerifiedAuthEmail(user: User): string | null {
  const email = user.email?.trim() ?? "";
  if (!email) {
    return null;
  }

  if (!user.email_confirmed_at) {
    return null;
  }

  return email.toLowerCase();
}

export function requireVerifiedAuthEmail(user: User): string {
  const email = getVerifiedAuthEmail(user);
  if (!email) {
    throw new Error("A verified email is required.");
  }
  return email;
}

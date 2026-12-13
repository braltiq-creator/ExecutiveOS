/**
 * Review hardening for invitation and membership security.
 * These assertions inspect migration and application contracts.
 * They do not execute PostgreSQL, RLS, grants, or concurrent transactions.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SQL_018 = readFileSync(
  resolve(
    process.cwd(),
    "supabase/migrations/018_invitation_membership_review_hardening.sql",
  ),
  "utf8",
);
const QUERIES = readFileSync(
  resolve(process.cwd(), "src/lib/organizations/queries.ts"),
  "utf8",
);
const TYPES = readFileSync(
  resolve(process.cwd(), "src/lib/organizations/types.ts"),
  "utf8",
);

function functionBody(sql: string, name: string): string {
  const start = sql.indexOf(`function public.${name}`);
  expect(start).toBeGreaterThanOrEqual(0);
  const end = sql.indexOf("$$;", start);
  expect(end).toBeGreaterThan(start);
  return sql.slice(start, end);
}

describe("migration 018 converges invitation security after 016/017", () => {
  it("drops lookup before recreate so either prior return shape can be replaced", () => {
    const dropAt = SQL_018.indexOf(
      "drop function if exists public.lookup_pending_invitation_by_code(text)",
    );
    const createAt = SQL_018.indexOf(
      "create function public.lookup_pending_invitation_by_code",
    );
    expect(dropAt).toBeGreaterThanOrEqual(0);
    expect(createAt).toBeGreaterThan(dropAt);
  });

  it("lookup fails closed without a confirmed email and omits invitation codes", () => {
    const body = functionBody(SQL_018, "lookup_pending_invitation_by_code");
    expect(body).toContain("verified_auth_email()");
    expect(body).toContain("auth.uid() is null or verified_email is null");
    expect(body).toContain("lower(trim(i.email)) = verified_email");
    expect(body).toContain("i.status = 'pending'");
    expect(body).toContain("i.expires_at > now()");
    expect(body).not.toContain("invitation_code text");
    expect(body).not.toContain("i.invitation_code,");
  });

  it("recipient list returns only invitations for the verified caller email", () => {
    const body = functionBody(SQL_018, "list_pending_invitations_for_caller");
    expect(body).toContain("lower(trim(i.email)) = verified_email");
    expect(body).toContain("verified_email is null");
    expect(body).not.toContain("invitation_code");
  });

  it("acceptance locks the invitation, preserves owners, and consumes once", () => {
    const body = functionBody(
      SQL_018,
      "accept_organization_invitation_by_code",
    );
    expect(body).toContain("for update");
    expect(body).toContain("EMAIL_NOT_VERIFIED");
    expect(body).toContain("lower(trim(v_inv.email)) is distinct from v_email");
    expect(body).toContain("v_member.role = 'owner'");
    expect(body).toContain("m.role <> 'owner'");
    expect(body).toContain("and i.status = 'pending'");
    expect(body).toContain("ALREADY_USED");
    expect(body).toContain("MEMBERSHIP_WRITE_FAILED");
    expect(body).toContain(
      "v_inv.role not in ('executive', 'manager', 'contributor', 'viewer')",
    );
  });

  it("accept by id does not return another recipient's invitation code", () => {
    const body = functionBody(SQL_018, "accept_organization_invitation_by_id");
    expect(body).toContain("lower(trim(i.email)) = v_email");
    expect(body).toContain("NOT_FOUND");
    expect(body).not.toContain("return query\n  select v_code");
  });

  it("does not grant verified_auth_email to authenticated callers", () => {
    expect(SQL_018).toContain(
      "revoke all on function public.verified_auth_email() from authenticated",
    );
    expect(SQL_018).not.toContain(
      "grant execute on function public.verified_auth_email() to authenticated",
    );
  });

  it("sets empty search_path on replaced security definer helpers", () => {
    for (const name of [
      "is_active_organization_member",
      "organization_member_role",
      "is_organization_owner",
      "can_manage_organization_members",
      "organization_has_active_owner",
      "verified_auth_email",
    ]) {
      const body = functionBody(SQL_018, name);
      expect(body).toContain("set search_path = ''");
      expect(body).toContain("security definer");
    }
  });

  it("makes organization creator identity immutable", () => {
    expect(SQL_018).toContain("ORGANIZATION_CREATOR_IMMUTABLE");
    expect(SQL_018).toContain(
      "new.created_by is distinct from old.created_by",
    );
  });

  it("limits first-owner bootstrap to a creator organization without an active owner", () => {
    expect(SQL_018).toContain(
      "and not public.organization_has_active_owner(organization_id)",
    );
    expect(SQL_018).toContain("o.created_by = auth.uid()");
    expect(SQL_018).toContain("role = 'owner'");
    expect(SQL_018).toContain("status = 'active'");
  });

  it("allows accepted_by to be cleared only by the auth user referential update", () => {
    const body = functionBody(SQL_018, "guard_organization_invitation_writes");
    expect(body).toContain("old.accepted_by is not null");
    expect(body).toContain("new.accepted_by is null");
    expect(body).toContain("new.status is not distinct from old.status");
    expect(body).toContain(
      "new.invitation_code is not distinct from old.invitation_code",
    );
  });

  it("protects owner membership status and blocks promotion to owner", () => {
    const body = functionBody(SQL_018, "guard_organization_member_writes");
    expect(body).toContain("new.status is distinct from old.status");
    expect(body).toContain("new.role = 'owner'");
    expect(body).toContain("old.role = 'owner'");
    expect(SQL_018).toContain("Owners can delete non-owner members");
    expect(SQL_018).not.toContain(
      'create policy "Owners can delete members"',
    );
  });

  it("drops leftover policies that could restore removed privileges", () => {
    for (const policy of [
      "Invitees can accept their invitations",
      "Invitees can insert membership from pending invitation",
      "Invitees can activate membership from pending invitation",
      "Users can insert own membership when accepting invite",
      "Users can update own membership when accepting invite",
      "Owners and executives can insert members",
      "Owners and executives can update members",
      "Managers can insert non-owner members",
      "Managers can update non-owner members",
      "Owners can insert owner members",
      "Owners can update members including owners",
      "Managers can update invitations",
    ]) {
      expect(SQL_018).toContain(`drop policy if exists "${policy}"`);
      expect(SQL_018).not.toContain(`create policy "${policy}"`);
    }
  });

  it("reapplies execute grants after function recreation", () => {
    expect(SQL_018).toContain(
      "grant execute on function public.lookup_pending_invitation_by_code(text) to authenticated",
    );
    expect(SQL_018).toContain(
      "grant execute on function public.accept_organization_invitation_by_code(text, text) to authenticated",
    );
    expect(SQL_018).toContain(
      "revoke all on function public.accept_organization_invitation_by_code(text, text) from public",
    );
    expect(SQL_018).toContain(
      "revoke all on function public.accept_organization_invitation_by_code(text, text) from anon",
    );
    expect(SQL_018).toContain("owner to postgres");
  });
});

describe("recipient invitation mapping does not invent missing codes", () => {
  it("does not substitute an empty invitation code", () => {
    expect(QUERIES).not.toContain('invitation_code ?? ""');
    expect(QUERIES).not.toContain('invited_by ?? ""');
    expect(QUERIES).not.toContain('organization_name ?? "Organization"');
  });

  it("recipient view type does not include invitation_code", () => {
    const start = TYPES.indexOf("export type PendingInvitationView");
    const end = TYPES.indexOf("export type InvitationLookupView");
    const view = TYPES.slice(start, end);
    expect(view).not.toContain("invitation_code");
    expect(view).toContain("organizationName: string");
  });
});

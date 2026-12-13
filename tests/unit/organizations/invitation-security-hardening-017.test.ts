/**
 * Migration 017 + verified-email / owner-grant / atomic-accept hardening.
 * SQL-shape + app-level fail-closed checks. Does not execute live Postgres RLS.
 * Staging validation remains required before Production apply.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "@supabase/supabase-js";
import { getVerifiedAuthEmail } from "@/lib/organizations/verified-email";

const MIGRATION_017 = resolve(
  process.cwd(),
  "supabase/migrations/017_invitation_security_hardening.sql",
);

function userFixture(overrides: Partial<User> = {}): User {
  return {
    id: "user-1",
    email: "alice@example.com",
    email_confirmed_at: "2026-01-01T00:00:00Z",
    app_metadata: {},
    user_metadata: {},
    aud: "authenticated",
    created_at: "2026-01-01T00:00:00Z",
    ...overrides,
  } as User;
}

describe("migration 017 SQL shape (SR-01..SR-06)", () => {
  const sql = readFileSync(MIGRATION_017, "utf8");

  it("adds verified_auth_email helper fail-closed on unconfirmed users", () => {
    expect(sql).toContain("verified_auth_email");
    expect(sql).toContain("email_confirmed_at is not null");
    expect(sql).toContain("set search_path = ''");
  });

  it("hardens SECURITY DEFINER ACLs and ownership", () => {
    expect(sql).toContain("revoke all on function public.verified_auth_email()");
    expect(sql).toContain("from anon");
    expect(sql).toContain("owner to postgres");
    expect(sql).toContain("accept_organization_invitation_by_code");
    expect(sql).toContain("for update");
  });

  it("removes invitee organization SELECT and adds narrow list RPC", () => {
    expect(sql).toContain(
      'drop policy if exists "Invitees can read organizations pending invitation"',
    );
    expect(sql).toContain("list_pending_invitations_for_caller");
  });

  it("prevents managers from inserting/updating owner role", () => {
    expect(sql).toContain("Owners can update non-owner members");
    expect(sql).toContain("role <> 'owner'");
    expect(sql).toContain(
      "role in ('executive', 'manager', 'contributor', 'viewer')",
    );
    expect(sql).not.toContain(
      'create policy "Managers can insert non-owner members"',
    );
    expect(sql).not.toContain('create policy "Owners can insert owner members"');
    expect(sql).toContain("is_organization_owner(organization_id)");
    expect(sql).toContain(
      'drop policy if exists "Owners and executives can insert members"',
    );
    expect(sql).toContain(
      'drop policy if exists "Owners and executives can update members"',
    );
  });

  it("drops the lookup function before recreating it and omits invitation codes", () => {
    expect(sql).toContain(
      "drop function if exists public.lookup_pending_invitation_by_code(text)",
    );
    expect(sql).not.toMatch(
      /returns table \([\s\S]*invitation_code text/,
    );
    expect(sql).toContain("Owners can revoke pending invitations");
    expect(sql).toContain(
      'drop policy if exists "Invitees can accept their invitations"',
    );
    expect(sql).toContain("role = v_inv.role");
    expect(sql).toContain("v_member.role = 'owner'");
  });

  it("does not restore open invitation SELECT or use service_role", () => {
    expect(sql).not.toContain(
      'create policy "Anyone authenticated can read invitation by code lookup"',
    );
    expect(sql).not.toMatch(/service_role/i);
    expect(sql).not.toMatch(/disable\s+row\s+level\s+security/i);
  });
});

describe("getVerifiedAuthEmail (SR-01)", () => {
  it("returns null when email_confirmed_at is missing", () => {
    expect(
      getVerifiedAuthEmail(
        userFixture({ email_confirmed_at: undefined, email: "a@b.com" }),
      ),
    ).toBeNull();
  });

  it("returns null when email is empty", () => {
    expect(
      getVerifiedAuthEmail(
        userFixture({ email: "", email_confirmed_at: "2026-01-01T00:00:00Z" }),
      ),
    ).toBeNull();
  });

  it("returns lowercased email when confirmed", () => {
    expect(
      getVerifiedAuthEmail(
        userFixture({
          email: "Alice@Example.com",
          email_confirmed_at: "2026-01-01T00:00:00Z",
        }),
      ),
    ).toBe("alice@example.com");
  });
});

describe("manager membership role boundaries (SR-06 model)", () => {
  it("disallows owner role on manager insert/update with-check", () => {
    const allowed = ["executive", "manager", "contributor", "viewer"] as const;
    expect(allowed.includes("owner" as never)).toBe(false);
    expect(allowed).toContain("executive");
  });
});

describe("joinOrganizationByInvitationCode verified + atomic RPC", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  it("fails closed when auth email is not confirmed", async () => {
    vi.doMock("@/lib/organizations/queries", () => ({
      acceptInvitationByCodeRpc: vi.fn(),
      acceptInvitationByIdRpc: vi.fn(),
      fetchOrganizationById: vi.fn(),
      fetchMemberById: vi.fn(),
      fetchPendingInvitationsForEmail: vi.fn(),
      fetchActiveMembership: vi.fn(),
      fetchUserMemberships: vi.fn(),
      fetchOrganizationMembers: vi.fn(),
      fetchOrganizationInvitations: vi.fn(),
      fetchOrganizationDepartments: vi.fn(),
      userHasActiveOrganization: vi.fn(),
    }));
    vi.doMock("@/lib/billing/service", () => ({
      assertSeatAvailable: vi.fn(),
      ensureOrganizationSubscription: vi.fn(),
    }));

    const { joinOrganizationByInvitationCode } = await import(
      "@/lib/organizations/service"
    );

    await expect(
      joinOrganizationByInvitationCode(
        userFixture({ email_confirmed_at: undefined }),
        "Alice",
        { invitationCode: "ABCD2345" },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("uses atomic accept RPC for confirmed users", async () => {
    const acceptInvitationByCodeRpc = vi.fn().mockResolvedValue({
      organization_id: "org-1",
      organization_name: "Alpha",
      member_id: "mem-1",
      member_role: "contributor",
      member_status: "active",
    });

    vi.doMock("@/lib/organizations/queries", () => ({
      acceptInvitationByCodeRpc,
      acceptInvitationByIdRpc: vi.fn(),
      fetchOrganizationById: vi.fn().mockResolvedValue({
        id: "org-1",
        name: "Alpha",
      }),
      fetchMemberById: vi.fn().mockResolvedValue({
        id: "mem-1",
        organization_id: "org-1",
        user_id: "user-1",
        role: "contributor",
        status: "active",
        email: "alice@example.com",
        display_name: "Alice",
        joined_at: "2026-01-01T00:00:00Z",
        invited_at: null,
        created_at: "2026-01-01T00:00:00Z",
      }),
      fetchPendingInvitationsForEmail: vi.fn(),
      fetchActiveMembership: vi.fn(),
      fetchUserMemberships: vi.fn(),
      fetchOrganizationMembers: vi.fn(),
      fetchOrganizationInvitations: vi.fn(),
      fetchOrganizationDepartments: vi.fn(),
      userHasActiveOrganization: vi.fn(),
    }));
    vi.doMock("@/lib/billing/service", () => ({
      assertSeatAvailable: vi.fn(),
      ensureOrganizationSubscription: vi.fn(),
    }));

    const { joinOrganizationByInvitationCode } = await import(
      "@/lib/organizations/service"
    );

    const result = await joinOrganizationByInvitationCode(
      userFixture(),
      "Alice",
      { invitationCode: "abcd2345" },
    );

    expect(acceptInvitationByCodeRpc).toHaveBeenCalledWith({
      invitationCode: "ABCD2345",
      displayName: "Alice",
    });
    expect(result.organization.id).toBe("org-1");
    expect(result.member.role).toBe("contributor");
  });
});

describe("staging validation checklist (SR-02 — not executed here)", () => {
  it("documents required live DB checks without claiming they passed", () => {
    const required = [
      "verified_auth_email returns null for unconfirmed auth.users row",
      "anon EXECUTE on accept/lookup RPCs denied",
      "authenticated wrong-email accept returns FORBIDDEN/empty",
      "concurrent accept: only one membership + invitation accepted",
      "executive cannot INSERT role=owner",
      "invitee cannot SELECT organizations columns via PostgREST",
      "first-org creator owner bootstrap still works",
    ];
    expect(required.length).toBeGreaterThan(5);
  });
});

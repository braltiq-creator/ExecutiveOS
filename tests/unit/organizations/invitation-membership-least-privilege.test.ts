/**
 * Migration 016 — invitation + membership least-privilege.
 * Models effective permissive-OR policy composition without a live DB.
 * Also asserts migration SQL shape and acceptInvitation email requirements.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const MIGRATION_016 = resolve(
  process.cwd(),
  "supabase/migrations/016_invitation_membership_least_privilege.sql",
);

type Invitation = {
  id: string;
  organization_id: string;
  email: string;
  role: "executive" | "manager" | "contributor" | "viewer";
  invitation_code: string;
  status: "pending" | "accepted" | "revoked" | "expired";
  expires_at: string;
  accepted_by: string | null;
};

type Org = {
  id: string;
  name: string;
  archived_at: string | null;
  created_by: string;
};

type Member = {
  organization_id: string;
  user_id: string;
  role: "owner" | "executive" | "manager" | "contributor" | "viewer";
  status: "active" | "invited" | "suspended" | "removed";
};

type Auth = { uid: string | null; email: string | null };

function jwtEmail(auth: Auth): string {
  return (auth.email ?? "").trim().toLowerCase();
}

function canManageMembers(
  members: Member[],
  orgId: string,
  auth: Auth,
): boolean {
  if (!auth.uid) return false;
  return members.some(
    (m) =>
      m.organization_id === orgId &&
      m.user_id === auth.uid &&
      m.status === "active" &&
      (m.role === "owner" || m.role === "executive"),
  );
}

/** Pre-016 open SELECT (bug) */
function canSelectInvitationOpenPending(inv: Invitation, auth: Auth): boolean {
  return inv.status === "pending" && auth.uid !== null;
}

/** Post-016 manager SELECT */
function canSelectInvitationAsManager(
  inv: Invitation,
  members: Member[],
  auth: Auth,
): boolean {
  return canManageMembers(members, inv.organization_id, auth);
}

/** Post-016 invitee SELECT */
function canSelectInvitationAsInvitee(inv: Invitation, auth: Auth): boolean {
  const email = jwtEmail(auth);
  return (
    inv.status === "pending" &&
    email.length > 0 &&
    inv.email.toLowerCase() === email
  );
}

/** Post-016 effective SELECT (permissive OR; open policy removed) */
function canSelectInvitation(
  inv: Invitation,
  members: Member[],
  auth: Auth,
): boolean {
  if (!auth.uid) return false;
  return (
    canSelectInvitationAsManager(inv, members, auth) ||
    canSelectInvitationAsInvitee(inv, auth)
  );
}

/** Post-016 code RPC lookup */
function lookupPendingInvitationByCode(
  invitations: Invitation[],
  orgs: Org[],
  code: string,
  auth: Auth,
  now = new Date(),
): Invitation | null {
  if (!auth.uid) return null;
  const email = jwtEmail(auth);
  const normalized = code.trim().toUpperCase().replace(/\s+/g, "");
  if (!email || !normalized) return null;

  const match = invitations.find(
    (i) =>
      i.invitation_code === normalized &&
      i.status === "pending" &&
      new Date(i.expires_at) > now &&
      i.email.toLowerCase() === email,
  );
  if (!match) return null;
  const org = orgs.find((o) => o.id === match.organization_id && !o.archived_at);
  return org ? match : null;
}

function canAcceptInvitationUpdate(
  before: Invitation,
  after: Invitation,
  auth: Auth,
  now = new Date(),
): boolean {
  const email = jwtEmail(auth);
  if (!auth.uid || !email) return false;
  const usingOk =
    before.status === "pending" &&
    new Date(before.expires_at) > now &&
    before.email.toLowerCase() === email;
  const checkOk =
    after.status === "accepted" &&
    after.accepted_by === auth.uid &&
    after.email.toLowerCase() === email;
  return usingOk && checkOk;
}

function canInsertCreatorOwner(
  orgs: Org[],
  auth: Auth,
  row: Member,
): boolean {
  if (!auth.uid || auth.uid !== row.user_id) return false;
  if (row.role !== "owner" || row.status !== "active") return false;
  const org = orgs.find((o) => o.id === row.organization_id);
  return Boolean(org && !org.archived_at && org.created_by === auth.uid);
}

function canInsertFromInvitation(
  invitations: Invitation[],
  auth: Auth,
  row: Member,
  now = new Date(),
): boolean {
  const email = jwtEmail(auth);
  if (!auth.uid || auth.uid !== row.user_id || !email) return false;
  if (row.status !== "active") return false;
  if (!["executive", "manager", "contributor", "viewer"].includes(row.role)) {
    return false;
  }
  return invitations.some(
    (i) =>
      i.organization_id === row.organization_id &&
      i.status === "pending" &&
      new Date(i.expires_at) > now &&
      i.email.toLowerCase() === email &&
      i.role === row.role,
  );
}

function canInsertMembership(
  orgs: Org[],
  invitations: Invitation[],
  members: Member[],
  auth: Auth,
  row: Member,
): boolean {
  if (!auth.uid) return false;
  const asManager = canManageMembers(members, row.organization_id, auth);
  return (
    asManager ||
    canInsertCreatorOwner(orgs, auth, row) ||
    canInsertFromInvitation(invitations, auth, row)
  );
}

function canSelfEscalateToOwner(
  orgs: Org[],
  invitations: Invitation[],
  members: Member[],
  auth: Auth,
  orgId: string,
): boolean {
  return canInsertMembership(orgs, invitations, members, auth, {
    organization_id: orgId,
    user_id: auth.uid ?? "",
    role: "owner",
    status: "active",
  });
}

describe("migration 016 SQL shape", () => {
  const sql = readFileSync(MIGRATION_016, "utf8");

  it("adds lookup RPC and drops open invitation SELECT", () => {
    expect(sql).toContain("lookup_pending_invitation_by_code");
    expect(sql).toContain("security definer");
    expect(sql).toContain(
      'drop policy if exists "Anyone authenticated can read invitation by code lookup"',
    );
    expect(sql).toContain("grant execute");
    expect(sql).toContain("to authenticated");
  });

  it("replaces unconstrained self membership policies", () => {
    expect(sql).toContain(
      'drop policy if exists "Users can insert own membership when accepting invite"',
    );
    expect(sql).toContain(
      'drop policy if exists "Users can update own membership when accepting invite"',
    );
    expect(sql).toContain("Creators can insert own owner membership");
    expect(sql).toContain(
      "Invitees can insert membership from pending invitation",
    );
  });

  it("does not rewrite historical migrations or disable RLS", () => {
    expect(sql).not.toMatch(/disable\s+row\s+level\s+security/i);
    expect(sql).not.toContain("001_executive_onboarding");
    expect(sql).not.toMatch(/service_role/i);
  });
});

describe("invitation SELECT composition (016)", () => {
  const orgA = "org-a";
  const orgB = "org-b";
  const pendingA: Invitation = {
    id: "inv-a",
    organization_id: orgA,
    email: "alice@example.com",
    role: "contributor",
    invitation_code: "ABCD2345",
    status: "pending",
    expires_at: new Date(Date.now() + 86_400_000).toISOString(),
    accepted_by: null,
  };
  const pendingB: Invitation = {
    ...pendingA,
    id: "inv-b",
    organization_id: orgB,
    email: "bob@example.com",
    invitation_code: "ZZZZ9999",
  };
  const members: Member[] = [
    {
      organization_id: orgA,
      user_id: "owner-a",
      role: "owner",
      status: "active",
    },
  ];

  it("unauthenticated cannot select invitations", () => {
    expect(
      canSelectInvitation(pendingA, members, { uid: null, email: null }),
    ).toBe(false);
  });

  it("unrelated authenticated user cannot enumerate pending invitations", () => {
    const stranger = { uid: "user-x", email: "x@example.com" };
    expect(canSelectInvitation(pendingA, members, stranger)).toBe(false);
    expect(canSelectInvitation(pendingB, members, stranger)).toBe(false);
    // Pre-016 open policy would have allowed this:
    expect(canSelectInvitationOpenPending(pendingA, stranger)).toBe(true);
  });

  it("cross-tenant: org A owner cannot read org B invitations", () => {
    const ownerA = { uid: "owner-a", email: "owner@a.example" };
    expect(canSelectInvitation(pendingA, members, ownerA)).toBe(true);
    expect(canSelectInvitation(pendingB, members, ownerA)).toBe(false);
  });

  it("invitee can read only invitations for their email", () => {
    const alice = { uid: "user-alice", email: "alice@example.com" };
    expect(canSelectInvitation(pendingA, members, alice)).toBe(true);
    expect(canSelectInvitation(pendingB, members, alice)).toBe(false);
  });

  it("empty JWT email cannot use invitee SELECT", () => {
    expect(
      canSelectInvitation(pendingA, members, {
        uid: "user-alice",
        email: "",
      }),
    ).toBe(false);
    expect(
      canSelectInvitation(pendingA, members, {
        uid: "user-alice",
        email: null,
      }),
    ).toBe(false);
  });

  it("non-admin member without manage role cannot manage-select invitations", () => {
    const viewerMembers: Member[] = [
      ...members,
      {
        organization_id: orgA,
        user_id: "viewer-a",
        role: "viewer",
        status: "active",
      },
    ];
    expect(
      canSelectInvitationAsManager(pendingA, viewerMembers, {
        uid: "viewer-a",
        email: "v@a.example",
      }),
    ).toBe(false);
  });
});

describe("invitation code RPC (016)", () => {
  const orgs: Org[] = [
    {
      id: "org-a",
      name: "Alpha",
      archived_at: null,
      created_by: "owner-a",
    },
  ];
  const invitations: Invitation[] = [
    {
      id: "inv-a",
      organization_id: "org-a",
      email: "alice@example.com",
      role: "manager",
      invitation_code: "ABCD2345",
      status: "pending",
      expires_at: new Date(Date.now() + 86_400_000).toISOString(),
      accepted_by: null,
    },
  ];

  it("recipient can look up own valid code", () => {
    const found = lookupPendingInvitationByCode(
      invitations,
      orgs,
      "abcd 2345",
      { uid: "user-alice", email: "alice@example.com" },
    );
    expect(found?.id).toBe("inv-a");
  });

  it("unrelated user with code cannot look up (email mismatch)", () => {
    expect(
      lookupPendingInvitationByCode(invitations, orgs, "ABCD2345", {
        uid: "user-eve",
        email: "eve@example.com",
      }),
    ).toBeNull();
  });

  it("unauthenticated cannot look up", () => {
    expect(
      lookupPendingInvitationByCode(invitations, orgs, "ABCD2345", {
        uid: null,
        email: "alice@example.com",
      }),
    ).toBeNull();
  });

  it("expired invitation cannot be looked up", () => {
    const expired: Invitation[] = [
      {
        ...invitations[0]!,
        expires_at: new Date(Date.now() - 1000).toISOString(),
      },
    ];
    expect(
      lookupPendingInvitationByCode(expired, orgs, "ABCD2345", {
        uid: "user-alice",
        email: "alice@example.com",
      }),
    ).toBeNull();
  });

  it("revoked/accepted invitations cannot be looked up", () => {
    for (const status of ["revoked", "accepted"] as const) {
      const rows: Invitation[] = [{ ...invitations[0]!, status }];
      expect(
        lookupPendingInvitationByCode(rows, orgs, "ABCD2345", {
          uid: "user-alice",
          email: "alice@example.com",
        }),
      ).toBeNull();
    }
  });
});

describe("invitation accept UPDATE (016)", () => {
  const pending: Invitation = {
    id: "inv-a",
    organization_id: "org-a",
    email: "alice@example.com",
    role: "contributor",
    invitation_code: "ABCD2345",
    status: "pending",
    expires_at: new Date(Date.now() + 86_400_000).toISOString(),
    accepted_by: null,
  };

  it("recipient can transition pending → accepted for self", () => {
    const after = {
      ...pending,
      status: "accepted" as const,
      accepted_by: "user-alice",
    };
    expect(
      canAcceptInvitationUpdate(pending, after, {
        uid: "user-alice",
        email: "alice@example.com",
      }),
    ).toBe(true);
  });

  it("wrong email cannot accept", () => {
    const after = {
      ...pending,
      status: "accepted" as const,
      accepted_by: "user-eve",
    };
    expect(
      canAcceptInvitationUpdate(pending, after, {
        uid: "user-eve",
        email: "eve@example.com",
      }),
    ).toBe(false);
  });

  it("expired invitation cannot be accepted", () => {
    const expired = {
      ...pending,
      expires_at: new Date(Date.now() - 1000).toISOString(),
    };
    const after = {
      ...expired,
      status: "accepted" as const,
      accepted_by: "user-alice",
    };
    expect(
      canAcceptInvitationUpdate(expired, after, {
        uid: "user-alice",
        email: "alice@example.com",
      }),
    ).toBe(false);
  });
});

describe("membership INSERT composition (016)", () => {
  const orgs: Org[] = [
    {
      id: "org-a",
      name: "Alpha",
      archived_at: null,
      created_by: "owner-a",
    },
    {
      id: "org-b",
      name: "Beta",
      archived_at: null,
      created_by: "owner-b",
    },
  ];
  const invitations: Invitation[] = [
    {
      id: "inv-a",
      organization_id: "org-a",
      email: "alice@example.com",
      role: "contributor",
      invitation_code: "ABCD2345",
      status: "pending",
      expires_at: new Date(Date.now() + 86_400_000).toISOString(),
      accepted_by: null,
    },
  ];
  const members: Member[] = [
    {
      organization_id: "org-a",
      user_id: "owner-a",
      role: "owner",
      status: "active",
    },
  ];

  it("creator can insert own owner membership", () => {
    expect(
      canInsertCreatorOwner(orgs, { uid: "owner-a", email: "o@a.example" }, {
        organization_id: "org-a",
        user_id: "owner-a",
        role: "owner",
        status: "active",
      }),
    ).toBe(true);
  });

  it("arbitrary user cannot INSERT owner into another org", () => {
    expect(
      canSelfEscalateToOwner(
        orgs,
        invitations,
        members,
        { uid: "attacker", email: "a@evil.example" },
        "org-a",
      ),
    ).toBe(false);
  });

  it("invitee can INSERT only matching invitation role", () => {
    const alice = { uid: "user-alice", email: "alice@example.com" };
    expect(
      canInsertFromInvitation(invitations, alice, {
        organization_id: "org-a",
        user_id: "user-alice",
        role: "contributor",
        status: "active",
      }),
    ).toBe(true);
    expect(
      canInsertFromInvitation(invitations, alice, {
        organization_id: "org-a",
        user_id: "user-alice",
        role: "executive",
        status: "active",
      }),
    ).toBe(false);
  });

  it("admin lifecycle: owner/executive manage path still allows member insert", () => {
    expect(
      canInsertMembership(
        orgs,
        invitations,
        members,
        { uid: "owner-a", email: "o@a.example" },
        {
          organization_id: "org-a",
          user_id: "new-user",
          role: "viewer",
          status: "active",
        },
      ),
    ).toBe(true);
  });

  it("existing tenant-scoped manager access remains for org A only", () => {
    expect(
      canManageMembers(members, "org-a", {
        uid: "owner-a",
        email: "o@a.example",
      }),
    ).toBe(true);
    expect(
      canManageMembers(members, "org-b", {
        uid: "owner-a",
        email: "o@a.example",
      }),
    ).toBe(false);
  });
});

describe("acceptInvitation application guard (verified email + RPC)", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  function userFixture(overrides: Record<string, unknown> = {}) {
    return {
      id: "user-alice",
      email: "alice@example.com",
      email_confirmed_at: "2026-01-01T00:00:00Z",
      app_metadata: {},
      user_metadata: {},
      aud: "authenticated",
      created_at: "2026-01-01T00:00:00Z",
      ...overrides,
    };
  }

  it("rejects acceptance when email is missing", async () => {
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
        userFixture({ email: null, email_confirmed_at: undefined }) as never,
        "Alice",
        { invitationCode: "ABCD2345" },
      ),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("rejects acceptance when email is not verified", async () => {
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
        userFixture({ email_confirmed_at: undefined }) as never,
        "Alice",
        { invitationCode: "ABCD2345" },
      ),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("maps RPC forbidden when recipient email does not match", async () => {
    vi.doMock("@/lib/organizations/queries", () => ({
      acceptInvitationByCodeRpc: vi
        .fn()
        .mockRejectedValue(new Error("FORBIDDEN")),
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
        userFixture({
          id: "user-eve",
          email: "eve@example.com",
        }) as never,
        "Eve",
        { invitationCode: "ABCD2345" },
      ),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});

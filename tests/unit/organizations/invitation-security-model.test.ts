/**
 * Final invitation and membership security model after migrations 016 and 017.
 * Models permissive-OR policy composition and RPC rules without a live database.
 * These checks do not prove live Postgres enforcement.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SQL_006 = readFileSync(
  resolve(process.cwd(), "supabase/migrations/006_organizations.sql"),
  "utf8",
);
const SQL_012 = readFileSync(
  resolve(
    process.cwd(),
    "supabase/migrations/012_organization_creator_select_bootstrap.sql",
  ),
  "utf8",
);
const SQL_016 = readFileSync(
  resolve(
    process.cwd(),
    "supabase/migrations/016_invitation_membership_least_privilege.sql",
  ),
  "utf8",
);
const SQL_017 = readFileSync(
  resolve(
    process.cwd(),
    "supabase/migrations/017_invitation_security_hardening.sql",
  ),
  "utf8",
);

type Role = "owner" | "executive" | "manager" | "contributor" | "viewer";
type MemberStatus = "active" | "invited" | "suspended" | "removed";
type InviteStatus = "pending" | "accepted" | "revoked" | "expired";

type Org = {
  id: string;
  name: string;
  created_by: string;
  archived_at: string | null;
};

type Member = {
  id: string;
  organization_id: string;
  user_id: string;
  role: Role;
  status: MemberStatus;
};

type Invitation = {
  id: string;
  organization_id: string;
  email: string;
  role: Exclude<Role, "owner">;
  invitation_code: string;
  invited_by: string;
  status: InviteStatus;
  expires_at: string;
  accepted_at: string | null;
  accepted_by: string | null;
  created_at: string;
};

type Caller = {
  uid: string | null;
  email: string | null;
  confirmed: boolean;
};

function verifiedEmail(caller: Caller): string | null {
  if (!caller.uid || !caller.confirmed) return null;
  const email = caller.email?.trim().toLowerCase() ?? "";
  return email.length > 0 ? email : null;
}

function isOwner(members: Member[], orgId: string, uid: string | null): boolean {
  if (!uid) return false;
  return members.some(
    (member) =>
      member.organization_id === orgId &&
      member.user_id === uid &&
      member.status === "active" &&
      member.role === "owner",
  );
}

function canSelectOrganization(
  org: Org,
  members: Member[],
  uid: string | null,
): boolean {
  if (!uid || org.archived_at) return false;
  const member = members.some(
    (row) =>
      row.organization_id === org.id &&
      row.user_id === uid &&
      row.status === "active",
  );
  return member || org.created_by === uid;
}

function canInsertCreatorOwner(
  orgs: Org[],
  caller: Caller,
  row: Pick<Member, "organization_id" | "user_id" | "role" | "status">,
): boolean {
  if (!caller.uid || caller.uid !== row.user_id) return false;
  if (row.role !== "owner" || row.status !== "active") return false;
  const org = orgs.find((item) => item.id === row.organization_id);
  return Boolean(org && !org.archived_at && org.created_by === caller.uid);
}

function canInsertMembership(
  orgs: Org[],
  caller: Caller,
  row: Pick<Member, "organization_id" | "user_id" | "role" | "status">,
): boolean {
  return canInsertCreatorOwner(orgs, caller, row);
}

function canUpdateMembership(
  members: Member[],
  caller: Caller,
  before: Member,
  after: Pick<Member, "role" | "status" | "user_id" | "organization_id">,
): boolean {
  if (!isOwner(members, before.organization_id, caller.uid)) return false;
  if (before.role === "owner" || after.role === "owner") return false;
  if (after.user_id !== before.user_id) return false;
  if (after.organization_id !== before.organization_id) return false;
  return ["executive", "manager", "contributor", "viewer"].includes(after.role);
}

function canSelectInvitation(
  members: Member[],
  invitation: Invitation,
  caller: Caller,
): boolean {
  return isOwner(members, invitation.organization_id, caller.uid);
}

function canInsertInvitation(
  members: Member[],
  caller: Caller,
  invitation: Invitation,
): boolean {
  return (
    isOwner(members, invitation.organization_id, caller.uid) &&
    invitation.invited_by === caller.uid &&
    invitation.status === "pending" &&
    invitation.accepted_at === null &&
    invitation.accepted_by === null &&
    invitation.role !== ("owner" as never)
  );
}

function canUpdateInvitation(
  members: Member[],
  caller: Caller,
  before: Invitation,
  after: Invitation,
): boolean {
  if (!isOwner(members, before.organization_id, caller.uid)) return false;
  if (before.status !== "pending" || after.status !== "revoked") return false;
  return (
    before.organization_id === after.organization_id &&
    before.email === after.email &&
    before.role === after.role &&
    before.invitation_code === after.invitation_code &&
    before.invited_by === after.invited_by &&
    before.expires_at === after.expires_at &&
    before.accepted_at === after.accepted_at &&
    before.accepted_by === after.accepted_by
  );
}

function lookupInvitation(
  invitations: Invitation[],
  orgs: Org[],
  code: string,
  caller: Caller,
  now = new Date(),
): Omit<Invitation, "invitation_code" | "invited_by" | "accepted_at" | "accepted_by"> | null {
  const email = verifiedEmail(caller);
  const normalized = code.trim().toUpperCase().replace(/\s+/g, "");
  if (!caller.uid || !email || !normalized) return null;

  const match = invitations.find(
    (invitation) =>
      invitation.invitation_code === normalized &&
      invitation.status === "pending" &&
      new Date(invitation.expires_at) > now &&
      invitation.email.trim().toLowerCase() === email,
  );
  if (!match) return null;
  const org = orgs.find(
    (item) => item.id === match.organization_id && item.archived_at === null,
  );
  if (!org) return null;
  return {
    id: match.id,
    organization_id: match.organization_id,
    email: match.email,
    role: match.role,
    status: match.status,
    expires_at: match.expires_at,
    created_at: match.created_at,
  };
}

type AcceptResult =
  | { ok: true; member: Member; invitation: Invitation }
  | { ok: false; reason: string };

function acceptInvitation(
  state: { orgs: Org[]; members: Member[]; invitations: Invitation[] },
  caller: Caller,
  code: string,
  now = new Date(),
): AcceptResult {
  if (!caller.uid) return { ok: false, reason: "NOT_AUTHENTICATED" };
  const email = verifiedEmail(caller);
  if (!email) return { ok: false, reason: "EMAIL_NOT_VERIFIED" };

  const invitation = state.invitations.find(
    (row) => row.invitation_code === code.trim().toUpperCase(),
  );
  if (!invitation) return { ok: false, reason: "NOT_FOUND" };
  if (invitation.status !== "pending" || new Date(invitation.expires_at) <= now) {
    return { ok: false, reason: "INVALID_OR_EXPIRED" };
  }
  if (invitation.email.trim().toLowerCase() !== email) {
    return { ok: false, reason: "FORBIDDEN" };
  }
  if (!["executive", "manager", "contributor", "viewer"].includes(invitation.role)) {
    return { ok: false, reason: "INVALID_ROLE" };
  }
  const org = state.orgs.find(
    (row) => row.id === invitation.organization_id && row.archived_at === null,
  );
  if (!org) return { ok: false, reason: "NOT_FOUND" };

  const existing = state.members.find(
    (row) =>
      row.organization_id === invitation.organization_id &&
      row.user_id === caller.uid,
  );

  let member: Member;
  if (existing?.role === "owner") {
    member = existing;
  } else if (existing) {
    existing.role = invitation.role;
    existing.status = "active";
    member = existing;
  } else {
    member = {
      id: `mem-${caller.uid}`,
      organization_id: invitation.organization_id,
      user_id: caller.uid,
      role: invitation.role,
      status: "active",
    };
    state.members.push(member);
  }

  if (invitation.status !== "pending") {
    return { ok: false, reason: "ALREADY_USED" };
  }
  invitation.status = "accepted";
  invitation.accepted_by = caller.uid;
  invitation.accepted_at = now.toISOString();
  return { ok: true, member, invitation };
}

const future = () => new Date(Date.now() + 86_400_000).toISOString();

function invitation(overrides: Partial<Invitation> = {}): Invitation {
  return {
    id: "inv-a",
    organization_id: "org-a",
    email: "alice@example.com",
    role: "contributor",
    invitation_code: "ABCD2345",
    invited_by: "owner-a",
    status: "pending",
    expires_at: future(),
    accepted_at: null,
    accepted_by: null,
    created_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

describe("organization creator bootstrap remains available", () => {
  const orgs: Org[] = [
    { id: "org-a", name: "Alpha", created_by: "owner-a", archived_at: null },
  ];

  it("creator can select the new organization before membership exists", () => {
    expect(SQL_012).toContain("Creators can read organizations they created");
    expect(
      canSelectOrganization(orgs[0]!, [], "owner-a"),
    ).toBe(true);
  });

  it("creator can insert the first active owner membership", () => {
    expect(SQL_016).toContain("Creators can insert own owner membership");
    expect(
      canInsertCreatorOwner(orgs, { uid: "owner-a", email: "o@a.example", confirmed: true }, {
        organization_id: "org-a",
        user_id: "owner-a",
        role: "owner",
        status: "active",
      }),
    ).toBe(true);
  });

  it("bootstrap policies for departments and starter subscription stay owner-scoped", () => {
    expect(SQL_006).toContain("Owners can manage departments");
    const billing = readFileSync(
      resolve(process.cwd(), "supabase/migrations/007_billing.sql"),
      "utf8",
    );
    expect(billing).toContain("Owners can manage subscription rows");
    expect(SQL_006).toContain("Owners can update organizations");
  });

  it("a non-creator cannot insert an owner membership", () => {
    expect(
      canInsertMembership(
        orgs,
        { uid: "attacker", email: "a@evil.example", confirmed: true },
        {
          organization_id: "org-a",
          user_id: "attacker",
          role: "owner",
          status: "active",
        },
      ),
    ).toBe(false);
  });
});

describe("invitation lookup recipient and verification scope", () => {
  const orgs: Org[] = [
    { id: "org-a", name: "Alpha", created_by: "owner-a", archived_at: null },
  ];

  it("verified recipient can look up a pending invitation without receiving the code", () => {
    const found = lookupInvitation(
      [invitation()],
      orgs,
      "abcd 2345",
      { uid: "alice", email: "Alice@Example.com", confirmed: true },
    );
    expect(found?.id).toBe("inv-a");
    expect(found).not.toHaveProperty("invitation_code");
  });

  it("unverified recipient cannot look up an invitation", () => {
    expect(
      lookupInvitation([invitation()], orgs, "ABCD2345", {
        uid: "alice",
        email: "alice@example.com",
        confirmed: false,
      }),
    ).toBeNull();
  });

  it("mismatched email cannot look up an invitation", () => {
    expect(
      lookupInvitation([invitation()], orgs, "ABCD2345", {
        uid: "eve",
        email: "eve@example.com",
        confirmed: true,
      }),
    ).toBeNull();
  });

  it("016 lookup requires a confirmed auth.users email", () => {
    expect(SQL_016).toContain("email_confirmed_at is not null");
    expect(SQL_016).toContain("from auth.users u");
    expect(SQL_016).not.toContain("auth.jwt() ->> 'email'");
  });

  it("list RPC result shape omits invitation_code", () => {
    const listBlock = SQL_017.slice(
      SQL_017.indexOf("create function public.list_pending_invitations_for_caller"),
      SQL_017.indexOf("revoke all on function public.list_pending_invitations_for_caller"),
    );
    expect(listBlock).not.toContain("invitation_code");
    expect(listBlock).toContain("verified_auth_email");
  });
});

describe("expired, revoked, mismatched, and unverified acceptance", () => {
  const orgs: Org[] = [
    { id: "org-a", name: "Alpha", created_by: "owner-a", archived_at: null },
  ];
  const alice: Caller = {
    uid: "alice",
    email: "alice@example.com",
    confirmed: true,
  };

  it("rejects an expired invitation", () => {
    const state = {
      orgs,
      members: [] as Member[],
      invitations: [
        invitation({ expires_at: new Date(Date.now() - 1000).toISOString() }),
      ],
    };
    expect(acceptInvitation(state, alice, "ABCD2345")).toEqual({
      ok: false,
      reason: "INVALID_OR_EXPIRED",
    });
  });

  it("rejects a revoked invitation", () => {
    const state = {
      orgs,
      members: [] as Member[],
      invitations: [invitation({ status: "revoked" })],
    };
    expect(acceptInvitation(state, alice, "ABCD2345").ok).toBe(false);
  });

  it("rejects a mismatched recipient", () => {
    const state = {
      orgs,
      members: [] as Member[],
      invitations: [invitation()],
    };
    expect(
      acceptInvitation(
        state,
        { uid: "eve", email: "eve@example.com", confirmed: true },
        "ABCD2345",
      ),
    ).toEqual({ ok: false, reason: "FORBIDDEN" });
    expect(state.invitations[0]?.status).toBe("pending");
  });

  it("rejects an unverified recipient", () => {
    const state = {
      orgs,
      members: [] as Member[],
      invitations: [invitation()],
    };
    expect(
      acceptInvitation(
        state,
        { uid: "alice", email: "alice@example.com", confirmed: false },
        "ABCD2345",
      ),
    ).toEqual({ ok: false, reason: "EMAIL_NOT_VERIFIED" });
  });
});

describe("successful acceptance and invitation consumption", () => {
  it("creates an active membership and consumes the invitation once", () => {
    const state = {
      orgs: [
        { id: "org-a", name: "Alpha", created_by: "owner-a", archived_at: null },
      ],
      members: [] as Member[],
      invitations: [invitation()],
    };
    const result = acceptInvitation(
      state,
      { uid: "alice", email: "alice@example.com", confirmed: true },
      "ABCD2345",
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.member.role).toBe("contributor");
      expect(result.member.status).toBe("active");
      expect(result.invitation.status).toBe("accepted");
    }
    expect(state.members).toHaveLength(1);
  });

  it("reactivates a prior non-owner membership at the invitation role", () => {
    const state = {
      orgs: [
        { id: "org-a", name: "Alpha", created_by: "owner-a", archived_at: null },
      ],
      members: [
        {
          id: "mem-alice",
          organization_id: "org-a",
          user_id: "alice",
          role: "viewer" as const,
          status: "removed" as const,
        },
      ],
      invitations: [invitation({ role: "manager" })],
    };
    const result = acceptInvitation(
      state,
      { uid: "alice", email: "alice@example.com", confirmed: true },
      "ABCD2345",
    );
    expect(result.ok).toBe(true);
    expect(state.members[0]?.role).toBe("manager");
    expect(state.members[0]?.status).toBe("active");
    expect(state.members).toHaveLength(1);
  });
});

describe("duplicate and concurrent acceptance", () => {
  it("second acceptance of a consumed invitation fails", () => {
    const state = {
      orgs: [
        { id: "org-a", name: "Alpha", created_by: "owner-a", archived_at: null },
      ],
      members: [] as Member[],
      invitations: [invitation()],
    };
    const caller = {
      uid: "alice",
      email: "alice@example.com",
      confirmed: true,
    };
    expect(acceptInvitation(state, caller, "ABCD2345").ok).toBe(true);
    expect(acceptInvitation(state, caller, "ABCD2345")).toEqual({
      ok: false,
      reason: "INVALID_OR_EXPIRED",
    });
    expect(state.members).toHaveLength(1);
  });

  it("locks the invitation before consuming it", () => {
    expect(SQL_017).toContain("for update");
    expect(SQL_017).toContain("ALREADY_USED");
    expect(SQL_017).toContain("and i.status = 'pending'");
  });
});

describe("direct table writes cannot accept invitations", () => {
  const members: Member[] = [
    {
      id: "mem-owner",
      organization_id: "org-a",
      user_id: "owner-a",
      role: "owner",
      status: "active",
    },
  ];

  it("recipient cannot mark an invitation accepted through table UPDATE", () => {
    const before = invitation();
    const after = {
      ...before,
      status: "accepted" as const,
      accepted_by: "alice",
    };
    expect(
      canUpdateInvitation(
        members,
        { uid: "alice", email: "alice@example.com", confirmed: true },
        before,
        after,
      ),
    ).toBe(false);
    expect(SQL_017).toContain(
      'drop policy if exists "Invitees can accept their invitations"',
    );
    expect(SQL_017).not.toContain(
      'create policy "Invitees can accept their invitations"',
    );
  });

  it("recipient cannot insert or update membership to accept an invitation", () => {
    expect(
      canInsertMembership(
        [{ id: "org-a", name: "Alpha", created_by: "owner-a", archived_at: null }],
        { uid: "alice", email: "alice@example.com", confirmed: true },
        {
          organization_id: "org-a",
          user_id: "alice",
          role: "contributor",
          status: "active",
        },
      ),
    ).toBe(false);
    expect(SQL_017).toContain(
      'drop policy if exists "Invitees can insert membership from pending invitation"',
    );
    expect(SQL_017).toContain(
      'drop policy if exists "Invitees can activate membership from pending invitation"',
    );
    expect(SQL_017).not.toContain(
      'create policy "Invitees can insert membership from pending invitation"',
    );
  });
});

describe("existing owner cannot be downgraded", () => {
  it("acceptance leaves an existing owner role and status unchanged", () => {
    const state = {
      orgs: [
        { id: "org-a", name: "Alpha", created_by: "owner-a", archived_at: null },
      ],
      members: [
        {
          id: "mem-owner",
          organization_id: "org-a",
          user_id: "owner-a",
          role: "owner" as const,
          status: "active" as const,
        },
      ],
      invitations: [
        invitation({
          email: "owner@example.com",
          role: "viewer",
        }),
      ],
    };
    const result = acceptInvitation(
      state,
      { uid: "owner-a", email: "owner@example.com", confirmed: true },
      "ABCD2345",
    );
    expect(result.ok).toBe(true);
    expect(state.members[0]?.role).toBe("owner");
    expect(state.members[0]?.status).toBe("active");
    expect(SQL_017).toContain("v_member.role = 'owner'");
  });
});

describe("manager and executive cannot grant owner", () => {
  const members: Member[] = [
    {
      id: "mem-owner",
      organization_id: "org-a",
      user_id: "owner-a",
      role: "owner",
      status: "active",
    },
    {
      id: "mem-exec",
      organization_id: "org-a",
      user_id: "exec-a",
      role: "executive",
      status: "active",
    },
    {
      id: "mem-manager",
      organization_id: "org-a",
      user_id: "manager-a",
      role: "manager",
      status: "active",
    },
    {
      id: "mem-viewer",
      organization_id: "org-a",
      user_id: "viewer-a",
      role: "viewer",
      status: "active",
    },
  ];

  it("executive cannot update a member to owner", () => {
    expect(
      canUpdateMembership(
        members,
        { uid: "exec-a", email: "e@a.example", confirmed: true },
        members[3]!,
        {
          role: "owner",
          status: "active",
          user_id: "viewer-a",
          organization_id: "org-a",
        },
      ),
    ).toBe(false);
  });

  it("manager cannot insert an owner membership", () => {
    expect(
      canInsertMembership(
        [{ id: "org-a", name: "Alpha", created_by: "owner-a", archived_at: null }],
        { uid: "manager-a", email: "m@a.example", confirmed: true },
        {
          organization_id: "org-a",
          user_id: "new-user",
          role: "owner",
          status: "active",
        },
      ),
    ).toBe(false);
  });
});

describe("owner management is limited to intended actions", () => {
  const members: Member[] = [
    {
      id: "mem-owner",
      organization_id: "org-a",
      user_id: "owner-a",
      role: "owner",
      status: "active",
    },
    {
      id: "mem-viewer",
      organization_id: "org-a",
      user_id: "viewer-a",
      role: "viewer",
      status: "active",
    },
  ];
  const owner: Caller = {
    uid: "owner-a",
    email: "owner@example.com",
    confirmed: true,
  };

  it("owner can read and create pending invitations", () => {
    expect(canSelectInvitation(members, invitation(), owner)).toBe(true);
    expect(canInsertInvitation(members, owner, invitation())).toBe(true);
  });

  it("owner can revoke a pending invitation without changing immutable fields", () => {
    const before = invitation();
    expect(
      canUpdateInvitation(members, owner, before, {
        ...before,
        status: "revoked",
      }),
    ).toBe(true);
    expect(
      canUpdateInvitation(members, owner, before, {
        ...before,
        status: "revoked",
        role: "executive",
      }),
    ).toBe(false);
    expect(
      canUpdateInvitation(members, owner, before, {
        ...before,
        status: "accepted",
        accepted_by: "owner-a",
      }),
    ).toBe(false);
  });

  it("owner delete cannot remove an owner membership", () => {
    expect(SQL_017).toContain(
      'drop policy if exists "Owners can delete members"',
    );
    expect(SQL_017).toContain("Owners can delete non-owner members");
    expect(SQL_017).toContain("role <> 'owner'");
    expect(SQL_017).not.toContain(
      'create policy "Owners can delete members"',
    );
  });

  it("owner can change a non-owner role but cannot grant owner", () => {
    expect(
      canUpdateMembership(members, owner, members[1]!, {
        role: "manager",
        status: "active",
        user_id: "viewer-a",
        organization_id: "org-a",
      }),
    ).toBe(true);
    expect(
      canUpdateMembership(members, owner, members[1]!, {
        role: "owner",
        status: "active",
        user_id: "viewer-a",
        organization_id: "org-a",
      }),
    ).toBe(false);
  });

  it("executive cannot read organization invitations", () => {
    expect(
      canSelectInvitation(members, invitation(), {
        uid: "exec-a",
        email: "e@a.example",
        confirmed: true,
      }),
    ).toBe(false);
  });
});

describe("RPC grants, ownership, search_path, and security definer", () => {
  it("defines hardened functions with empty search_path and explicit ACLs", () => {
    for (const name of [
      "verified_auth_email",
      "lookup_pending_invitation_by_code",
      "list_pending_invitations_for_caller",
      "accept_organization_invitation_by_code",
      "accept_organization_invitation_by_id",
    ]) {
      expect(SQL_017).toContain(name);
    }
    expect(SQL_017).toContain("security definer");
    expect(SQL_017).toContain("set search_path = ''");
    expect(SQL_017).toContain("owner to postgres");
    expect(SQL_017).toContain("from public");
    expect(SQL_017).toContain("from anon");
    expect(SQL_017).toContain("to authenticated");
    expect(SQL_017).toContain("email_confirmed_at is not null");
  });

  it("does not recreate direct acceptance policies that would OR with removed privileges", () => {
    expect(SQL_017).not.toContain(
      'create policy "Invitees can accept their invitations"',
    );
    expect(SQL_017).not.toContain(
      'create policy "Managers can update invitations"',
    );
    expect(SQL_017).not.toContain("can_manage_organization_members(organization_id)");
  });
});

import { createClient } from "@/lib/supabase/server";
import type {
  InvitationLookupView,
  OrganizationDepartmentRecord,
  OrganizationInvitationRecord,
  OrganizationMemberRecord,
  OrganizationMembership,
  OrganizationRecord,
  PendingInvitationView,
} from "@/lib/organizations/types";
import { isInvitableRole } from "@/lib/organizations/types";

export async function fetchOrganizationById(
  organizationId: string,
): Promise<OrganizationRecord | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("organizations")
    .select("*")
    .eq("id", organizationId)
    .is("archived_at", null)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function fetchUserMemberships(
  userId: string,
): Promise<OrganizationMembership[]> {
  const supabase = await createClient();

  const { data: members, error } = await supabase
    .from("organization_members")
    .select("*")
    .eq("user_id", userId)
    .eq("status", "active")
    .order("joined_at", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  if (!members?.length) {
    return [];
  }

  const organizationIds = members.map((member) => member.organization_id);

  const { data: organizations, error: orgError } = await supabase
    .from("organizations")
    .select("*")
    .in("id", organizationIds)
    .is("archived_at", null);

  if (orgError) {
    throw new Error(orgError.message);
  }

  const organizationMap = new Map(
    (organizations ?? []).map((organization) => [organization.id, organization]),
  );

  return members
    .map((member) => {
      const organization = organizationMap.get(member.organization_id);

      if (!organization) {
        return null;
      }

      return { member, organization };
    })
    .filter((item): item is OrganizationMembership => item !== null);
}

export async function fetchActiveOrganizationId(
  userId: string,
): Promise<string | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("user_organization_preferences")
    .select("active_organization_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (data?.active_organization_id) {
    return data.active_organization_id;
  }

  const memberships = await fetchUserMemberships(userId);
  return memberships[0]?.organization.id ?? null;
}

export async function fetchActiveMembership(
  userId: string,
): Promise<OrganizationMembership | null> {
  const organizationId = await fetchActiveOrganizationId(userId);

  if (!organizationId) {
    return null;
  }

  const supabase = await createClient();

  const { data: member, error } = await supabase
    .from("organization_members")
    .select("*")
    .eq("user_id", userId)
    .eq("organization_id", organizationId)
    .eq("status", "active")
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!member) {
    return null;
  }

  const organization = await fetchOrganizationById(organizationId);

  if (!organization) {
    return null;
  }

  return { member, organization };
}

export async function userHasActiveOrganization(
  userId: string,
): Promise<boolean> {
  const membership = await fetchActiveMembership(userId);
  return membership !== null;
}

export async function fetchOrganizationMembers(
  organizationId: string,
): Promise<OrganizationMemberRecord[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("organization_members")
    .select("*")
    .eq("organization_id", organizationId)
    .neq("status", "removed")
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

export async function fetchOrganizationDepartments(
  organizationId: string,
): Promise<OrganizationDepartmentRecord[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("organization_departments")
    .select("*")
    .eq("organization_id", organizationId)
    .order("name", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

function requireLookupText(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`Invitation lookup returned an invalid ${field}.`);
  }
  return value;
}

export async function fetchInvitationByCode(
  invitationCode: string,
): Promise<InvitationLookupView | null> {
  const supabase = await createClient();

  // Least-privilege code redeem (016/017). Requires verified auth email.
  const { data, error } = await supabase.rpc(
    "lookup_pending_invitation_by_code",
    { p_code: invitationCode },
  );

  if (error) {
    throw new Error(error.message);
  }

  const row = Array.isArray(data) ? data[0] : data;

  if (!row) {
    return null;
  }

  if (!isInvitableRole(row.role)) {
    throw new Error("Invitation lookup returned an invalid role.");
  }

  return {
    id: requireLookupText(row.id, "id"),
    organization_id: requireLookupText(row.organization_id, "organization_id"),
    email: requireLookupText(row.email, "email"),
    role: row.role,
    status: row.status,
    expires_at: requireLookupText(row.expires_at, "expires_at"),
    created_at: requireLookupText(row.created_at, "created_at"),
  };
}

export async function fetchPendingInvitationsForEmail(
  _email: string,
): Promise<PendingInvitationView[]> {
  const supabase = await createClient();

  // Server/RPC DTO only — does not SELECT organizations via invitee table policy.
  const { data, error } = await supabase.rpc(
    "list_pending_invitations_for_caller",
  );

  if (error) {
    throw new Error(error.message);
  }

  const rows = Array.isArray(data) ? data : data ? [data] : [];

  return rows.map((row) => {
    if (!isInvitableRole(row.role)) {
      throw new Error("Invitation list returned an invalid role.");
    }

    return {
      id: requireLookupText(row.id, "id"),
      organization_id: requireLookupText(row.organization_id, "organization_id"),
      email: requireLookupText(row.email, "email"),
      role: row.role,
      status: row.status,
      expires_at: requireLookupText(row.expires_at, "expires_at"),
      created_at: requireLookupText(row.created_at, "created_at"),
      organizationName: requireLookupText(
        row.organization_name,
        "organization_name",
      ),
    };
  });
}

export type AcceptInvitationRpcResult = {
  organization_id: string;
  organization_name: string;
  member_id: string;
  member_role: string;
  member_status: string;
};

export async function acceptInvitationByCodeRpc(input: {
  invitationCode: string;
  displayName: string | null;
}): Promise<AcceptInvitationRpcResult> {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc(
    "accept_organization_invitation_by_code",
    {
      p_code: input.invitationCode,
      p_display_name: input.displayName,
    },
  );

  if (error) {
    throw new Error(error.message);
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw new Error("Invitation acceptance returned no membership.");
  }

  return row as AcceptInvitationRpcResult;
}

export async function acceptInvitationByIdRpc(input: {
  invitationId: string;
  displayName: string | null;
}): Promise<AcceptInvitationRpcResult> {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc(
    "accept_organization_invitation_by_id",
    {
      p_invitation_id: input.invitationId,
      p_display_name: input.displayName,
    },
  );

  if (error) {
    throw new Error(error.message);
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw new Error("Invitation acceptance returned no membership.");
  }

  return row as AcceptInvitationRpcResult;
}

export async function fetchOrganizationInvitations(
  organizationId: string,
): Promise<OrganizationInvitationRecord[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("organization_invitations")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("status", "pending")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

export async function fetchMemberById(
  memberId: string,
): Promise<OrganizationMemberRecord | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("organization_members")
    .select("*")
    .eq("id", memberId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

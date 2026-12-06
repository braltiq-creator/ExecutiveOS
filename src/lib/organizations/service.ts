import {
  archiveOrganizationRecord,
  insertDefaultDepartments,
  insertOrganizationInvitationRecord,
  insertOrganizationMemberRecord,
  insertOrganizationRecord,
  removeOrganizationMemberRecord,
  revokeOrganizationInvitationRecord,
  updateOrganizationMemberRecord,
  updateOrganizationRecord,
  upsertActiveOrganizationPreference,
} from "@/lib/organizations/mutations";
import {
  canArchiveOrganization,
  canManageMembers,
  canUpdateMemberRoles,
  canUpdateOrganizationSettings,
  hasOrganizationPermission,
} from "@/lib/organizations/permissions";
import {
  acceptInvitationByCodeRpc,
  acceptInvitationByIdRpc,
  fetchActiveMembership,
  fetchMemberById,
  fetchOrganizationById,
  fetchOrganizationDepartments,
  fetchOrganizationInvitations,
  fetchOrganizationMembers,
  fetchPendingInvitationsForEmail,
  fetchUserMemberships,
  userHasActiveOrganization,
} from "@/lib/organizations/queries";
import type {
  CreateOrganizationInput,
  InviteMemberInput,
  JoinOrganizationByCodeInput,
  OrganizationInvitationRecord,
  OrganizationMemberRecord,
  OrganizationMembership,
  OrganizationRecord,
  OrganizationRole,
  PendingInvitationView,
  UpdateMemberRoleInput,
  UpdateOrganizationInput,
} from "@/lib/organizations/types";
import { OrganizationError } from "@/lib/organizations/types";
import {
  normalizeInvitationCode,
  validateCreateOrganizationInput,
  validateInviteMemberInput,
  validateJoinByCodeInput,
  validateUpdateOrganizationInput,
} from "@/lib/organizations/validation";
import { getVerifiedAuthEmail } from "@/lib/organizations/verified-email";
import { assertSeatAvailable, ensureOrganizationSubscription } from "@/lib/billing/service";
import type { User } from "@supabase/supabase-js";

const INVITATION_TTL_DAYS = 14;

function invitationExpiryDate(): string {
  const expires = new Date();
  expires.setDate(expires.getDate() + INVITATION_TTL_DAYS);
  return expires.toISOString();
}

async function requireMembership(
  userId: string,
  organizationId?: string,
): Promise<OrganizationMembership> {
  const membership = organizationId
    ? await fetchUserMemberships(userId).then((items) =>
        items.find((item) => item.organization.id === organizationId) ?? null,
      )
    : await fetchActiveMembership(userId);

  if (!membership) {
    throw new OrganizationError(
      "Organization membership required.",
      "NOT_MEMBER",
    );
  }

  return membership;
}

function assertPermission(
  membership: OrganizationMembership,
  permission: Parameters<typeof hasOrganizationPermission>[1],
): void {
  if (!hasOrganizationPermission(membership.member.role, permission)) {
    throw new OrganizationError("Permission denied.", "FORBIDDEN");
  }
}

export async function createOrganization(
  userId: string,
  email: string | null,
  displayName: string | null,
  input: CreateOrganizationInput,
): Promise<OrganizationMembership> {
  const validated = validateCreateOrganizationInput(input);
  const organization = await insertOrganizationRecord(userId, validated);

  const member = await insertOrganizationMemberRecord({
    organizationId: organization.id,
    userId,
    role: "owner",
    email,
    displayName,
    joinedAt: new Date().toISOString(),
  });

  await upsertActiveOrganizationPreference(userId, organization.id);

  await insertDefaultDepartments(organization.id, [
    {
      name: "Executive Office",
      description: "Senior leadership and strategic operations.",
    },
    {
      name: "Operations",
      description: "Cross-functional execution and delivery.",
    },
  ]);

  await ensureOrganizationSubscription(organization.id);

  return { organization, member };
}

export async function updateOrganization(
  userId: string,
  input: UpdateOrganizationInput,
): Promise<OrganizationRecord> {
  const membership = await requireMembership(userId);

  if (!canUpdateOrganizationSettings(membership.member.role)) {
    throw new OrganizationError("Permission denied.", "FORBIDDEN");
  }

  const validated = validateUpdateOrganizationInput(input);
  return updateOrganizationRecord(membership.organization.id, validated);
}

export async function archiveOrganization(userId: string): Promise<OrganizationRecord> {
  const membership = await requireMembership(userId);

  if (!canArchiveOrganization(membership.member.role)) {
    throw new OrganizationError("Permission denied.", "FORBIDDEN");
  }

  return archiveOrganizationRecord(membership.organization.id);
}

export async function inviteOrganizationMember(
  userId: string,
  input: InviteMemberInput,
): Promise<OrganizationInvitationRecord> {
  const membership = await requireMembership(userId);

  if (!canManageMembers(membership.member.role)) {
    throw new OrganizationError("Permission denied.", "FORBIDDEN");
  }

  await assertSeatAvailable(membership.organization.id);

  const validated = validateInviteMemberInput(input);
  const members = await fetchOrganizationMembers(membership.organization.id);

  if (
    members.some(
      (member) =>
        member.email?.toLowerCase() === validated.email &&
        member.status === "active",
    )
  ) {
    throw new OrganizationError(
      "This user is already a member of the organization.",
      "ALREADY_MEMBER",
    );
  }

  return insertOrganizationInvitationRecord({
    organizationId: membership.organization.id,
    email: validated.email,
    role: validated.role,
    invitedBy: userId,
    expiresAt: invitationExpiryDate(),
  });
}

export async function removeOrganizationMember(
  userId: string,
  memberId: string,
): Promise<void> {
  const membership = await requireMembership(userId);

  if (!canManageMembers(membership.member.role)) {
    throw new OrganizationError("Permission denied.", "FORBIDDEN");
  }

  const target = await fetchMemberById(memberId);

  if (!target || target.organization_id !== membership.organization.id) {
    throw new OrganizationError("Member not found.", "NOT_FOUND");
  }

  if (target.role === "owner") {
    throw new OrganizationError("Owners cannot be removed.", "FORBIDDEN");
  }

  if (target.user_id === userId) {
    throw new OrganizationError("You cannot remove yourself.", "FORBIDDEN");
  }

  await removeOrganizationMemberRecord(memberId);
}

export async function updateOrganizationMemberRole(
  userId: string,
  input: UpdateMemberRoleInput,
): Promise<OrganizationMemberRecord> {
  const membership = await requireMembership(userId);

  if (!canUpdateMemberRoles(membership.member.role)) {
    throw new OrganizationError("Permission denied.", "FORBIDDEN");
  }

  const target = await fetchMemberById(input.memberId);

  if (!target || target.organization_id !== membership.organization.id) {
    throw new OrganizationError("Member not found.", "NOT_FOUND");
  }

  if (target.role === "owner" || input.role === "owner") {
    throw new OrganizationError(
      "Owner role cannot be changed through this action.",
      "FORBIDDEN",
    );
  }

  return updateOrganizationMemberRecord(input.memberId, { role: input.role });
}

function mapAcceptRpcError(error: unknown): never {
  const message = error instanceof Error ? error.message : String(error);
  const normalized = message.toUpperCase();

  if (normalized.includes("EMAIL_NOT_VERIFIED")) {
    throw new OrganizationError(
      "A verified email is required to accept an invitation.",
      "FORBIDDEN",
    );
  }
  if (normalized.includes("NOT_AUTHENTICATED") || normalized.includes("42501")) {
    throw new OrganizationError("Permission denied.", "FORBIDDEN");
  }
  if (normalized.includes("FORBIDDEN")) {
    throw new OrganizationError(
      "This invitation was sent to a different email address.",
      "FORBIDDEN",
    );
  }
  if (normalized.includes("EXPIRED") || normalized.includes("INVALID_OR_EXPIRED")) {
    throw new OrganizationError("Invitation has expired.", "EXPIRED");
  }
  if (normalized.includes("ALREADY_USED") || normalized.includes("INVALID")) {
    throw new OrganizationError("Invitation is no longer valid.", "INVALID");
  }
  if (normalized.includes("NOT_FOUND") || normalized.includes("P0002")) {
    throw new OrganizationError("Invitation not found.", "NOT_FOUND");
  }

  throw new OrganizationError(message, "UNKNOWN");
}

async function membershipFromAcceptRpc(
  userId: string,
  result: {
    organization_id: string;
    organization_name: string;
    member_id: string;
    member_role: string;
    member_status: string;
  },
): Promise<OrganizationMembership> {
  // After accept RPC, caller is an active member — org SELECT is member-scoped.
  const organization = await fetchOrganizationById(result.organization_id);
  if (!organization) {
    throw new OrganizationError("Organization not found.", "NOT_FOUND");
  }

  const member = await fetchMemberById(result.member_id);
  if (!member || member.user_id !== userId) {
    // Fall back to reconstructing from RPC DTO if SELECT lags.
    return {
      organization,
      member: {
        id: result.member_id,
        organization_id: result.organization_id,
        user_id: userId,
        role: result.member_role as OrganizationRole,
        status: result.member_status as OrganizationMemberRecord["status"],
        email: null,
        display_name: null,
        joined_at: new Date().toISOString(),
        invited_at: null,
        created_at: new Date().toISOString(),
      },
    };
  }

  return { organization, member };
}

export async function joinOrganizationByInvitationCode(
  user: User,
  displayName: string | null,
  input: JoinOrganizationByCodeInput,
): Promise<OrganizationMembership> {
  const verifiedEmail = getVerifiedAuthEmail(user);
  if (!verifiedEmail) {
    throw new OrganizationError(
      "A verified email is required to accept an invitation.",
      "FORBIDDEN",
    );
  }

  const validated = validateJoinByCodeInput(input);

  try {
    const accepted = await acceptInvitationByCodeRpc({
      invitationCode: normalizeInvitationCode(validated.invitationCode),
      displayName,
    });
    return membershipFromAcceptRpc(user.id, accepted);
  } catch (error) {
    if (error instanceof OrganizationError) {
      throw error;
    }
    mapAcceptRpcError(error);
  }
}

export async function joinOrganizationByInvitationId(
  user: User,
  displayName: string | null,
  invitationId: string,
): Promise<OrganizationMembership> {
  const verifiedEmail = getVerifiedAuthEmail(user);
  if (!verifiedEmail) {
    throw new OrganizationError(
      "A verified email is required to accept an invitation.",
      "FORBIDDEN",
    );
  }

  try {
    const accepted = await acceptInvitationByIdRpc({
      invitationId,
      displayName,
    });
    return membershipFromAcceptRpc(user.id, accepted);
  } catch (error) {
    if (error instanceof OrganizationError) {
      throw error;
    }
    mapAcceptRpcError(error);
  }
}

export async function getActiveOrganizationMembership(
  userId: string,
): Promise<OrganizationMembership | null> {
  return fetchActiveMembership(userId);
}

export async function listOrganizationMembers(
  userId: string,
): Promise<OrganizationMemberRecord[]> {
  const membership = await requireMembership(userId);
  assertPermission(membership, "members:read");
  return fetchOrganizationMembers(membership.organization.id);
}

export async function listOrganizationDepartments(userId: string) {
  const membership = await requireMembership(userId);
  assertPermission(membership, "departments:read");
  return fetchOrganizationDepartments(membership.organization.id);
}

export async function listPendingInvitations(userId: string) {
  const membership = await requireMembership(userId);
  assertPermission(membership, "members:read");
  return fetchOrganizationInvitations(membership.organization.id);
}

export async function listPendingInvitationsForUser(
  user: User,
): Promise<PendingInvitationView[]> {
  // Fail closed: RPC also requires verified_auth_email(); skip the round-trip.
  if (!getVerifiedAuthEmail(user)) {
    return [];
  }

  return fetchPendingInvitationsForEmail(user.email ?? "");
}

export async function revokeOrganizationInvitation(
  userId: string,
  invitationId: string,
): Promise<void> {
  const membership = await requireMembership(userId);

  if (!canManageMembers(membership.member.role)) {
    throw new OrganizationError("Permission denied.", "FORBIDDEN");
  }

  const invitations = await fetchOrganizationInvitations(
    membership.organization.id,
  );

  if (!invitations.some((invitation) => invitation.id === invitationId)) {
    throw new OrganizationError("Invitation not found.", "NOT_FOUND");
  }

  await revokeOrganizationInvitationRecord(invitationId);
}

export { userHasActiveOrganization };

export async function getOrganizationPageData(user: User) {
  const [membership, pendingInvitations] = await Promise.all([
    fetchActiveMembership(user.id),
    listPendingInvitationsForUser(user),
  ]);

  return { membership, pendingInvitations };
}

export async function getTeamPageData(userId: string) {
  const membership = await requireMembership(userId);

  const [members, invitations] = await Promise.all([
    fetchOrganizationMembers(membership.organization.id),
    fetchOrganizationInvitations(membership.organization.id),
  ]);

  return {
    membership,
    members,
    invitations,
  };
}

export async function getOrganizationSettingsData(userId: string) {
  const membership = await requireMembership(userId);
  assertPermission(membership, "settings:read");

  const departments = await fetchOrganizationDepartments(
    membership.organization.id,
  );

  return {
    membership,
    departments,
  };
}

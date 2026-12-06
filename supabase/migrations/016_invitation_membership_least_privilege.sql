-- PA-04 / PA-05: Invitation and membership least-privilege hardening.
-- Additive corrective migration. Does not rewrite 006/012.
--
-- Before applying to Production, verify live policies/grants match repository
-- expectations (pg_policies / information_schema). Do not assume this file
-- alone reflects Production state until applied.

-- ---------------------------------------------------------------------------
-- 1) Code lookup RPC (replaces open authenticated SELECT on invitations)
-- ---------------------------------------------------------------------------
create or replace function public.lookup_pending_invitation_by_code(p_code text)
returns table (
  id uuid,
  organization_id uuid,
  organization_name text,
  email text,
  role text,
  invitation_code text,
  invited_by uuid,
  status text,
  expires_at timestamptz,
  accepted_at timestamptz,
  accepted_by uuid,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  jwt_email text := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  normalized_code text := upper(trim(regexp_replace(coalesce(p_code, ''), '\s+', '', 'g')));
begin
  if auth.uid() is null then
    return;
  end if;

  if jwt_email = '' or normalized_code = '' then
    return;
  end if;

  return query
  select
    i.id,
    i.organization_id,
    o.name,
    i.email,
    i.role,
    i.invitation_code,
    i.invited_by,
    i.status,
    i.expires_at,
    i.accepted_at,
    i.accepted_by,
    i.created_at
  from public.organization_invitations i
  inner join public.organizations o
    on o.id = i.organization_id
   and o.archived_at is null
  where i.invitation_code = normalized_code
    and i.status = 'pending'
    and i.expires_at > now()
    and lower(i.email) = jwt_email;
end;
$$;

revoke all on function public.lookup_pending_invitation_by_code(text) from public;
grant execute on function public.lookup_pending_invitation_by_code(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2) Invitation SELECT: drop open pending-row enumeration
-- ---------------------------------------------------------------------------
drop policy if exists "Anyone authenticated can read invitation by code lookup"
  on public.organization_invitations;

-- Tighten invitee SELECT: require non-empty JWT email
drop policy if exists "Invitees can read invitations sent to their email"
  on public.organization_invitations;

create policy "Invitees can read invitations sent to their email"
  on public.organization_invitations for select
  using (
    status = 'pending'
    and length(trim(coalesce(auth.jwt() ->> 'email', ''))) > 0
    and lower(email) = lower(trim(auth.jwt() ->> 'email'))
  );

-- ---------------------------------------------------------------------------
-- 3) Invitation UPDATE (accept): constrain transition + recipient
-- ---------------------------------------------------------------------------
drop policy if exists "Invitees can accept their invitations"
  on public.organization_invitations;

create policy "Invitees can accept their invitations"
  on public.organization_invitations for update
  using (
    status = 'pending'
    and expires_at > now()
    and length(trim(coalesce(auth.jwt() ->> 'email', ''))) > 0
    and lower(email) = lower(trim(auth.jwt() ->> 'email'))
  )
  with check (
    status = 'accepted'
    and accepted_by = auth.uid()
    and length(trim(coalesce(auth.jwt() ->> 'email', ''))) > 0
    and lower(email) = lower(trim(auth.jwt() ->> 'email'))
  );

-- ---------------------------------------------------------------------------
-- 4) Organizations: invitees may read orgs they have a valid pending invite for
--    (required for accept flow RETURNING / name resolution without widening roster)
-- ---------------------------------------------------------------------------
drop policy if exists "Invitees can read organizations pending invitation"
  on public.organizations;

create policy "Invitees can read organizations pending invitation"
  on public.organizations for select
  using (
    archived_at is null
    and length(trim(coalesce(auth.jwt() ->> 'email', ''))) > 0
    and exists (
      select 1
      from public.organization_invitations i
      where i.organization_id = organizations.id
        and i.status = 'pending'
        and i.expires_at > now()
        and lower(i.email) = lower(trim(auth.jwt() ->> 'email'))
    )
  );

-- ---------------------------------------------------------------------------
-- 5) Membership: replace unconstrained self INSERT/UPDATE
-- ---------------------------------------------------------------------------
drop policy if exists "Users can insert own membership when accepting invite"
  on public.organization_members;

drop policy if exists "Users can update own membership when accepting invite"
  on public.organization_members;

-- First-owner bootstrap after createOrganization (created_by = auth.uid())
create policy "Creators can insert own owner membership"
  on public.organization_members for insert
  with check (
    auth.uid() = user_id
    and role = 'owner'
    and status = 'active'
    and exists (
      select 1
      from public.organizations o
      where o.id = organization_id
        and o.created_by = auth.uid()
        and o.archived_at is null
    )
  );

-- Accept invite: insert membership matching a valid pending invitation
create policy "Invitees can insert membership from pending invitation"
  on public.organization_members for insert
  with check (
    auth.uid() = user_id
    and role in ('executive', 'manager', 'contributor', 'viewer')
    and status = 'active'
    and length(trim(coalesce(auth.jwt() ->> 'email', ''))) > 0
    and exists (
      select 1
      from public.organization_invitations i
      where i.organization_id = organization_id
        and i.status = 'pending'
        and i.expires_at > now()
        and lower(i.email) = lower(trim(auth.jwt() ->> 'email'))
        and i.role = organization_members.role
    )
  );

-- Accept invite when a prior membership row exists: activate + set invite role only
create policy "Invitees can activate membership from pending invitation"
  on public.organization_members for update
  using (
    auth.uid() = user_id
    and length(trim(coalesce(auth.jwt() ->> 'email', ''))) > 0
    and exists (
      select 1
      from public.organization_invitations i
      where i.organization_id = organization_members.organization_id
        and i.status = 'pending'
        and i.expires_at > now()
        and lower(i.email) = lower(trim(auth.jwt() ->> 'email'))
    )
  )
  with check (
    auth.uid() = user_id
    and status = 'active'
    and role in ('executive', 'manager', 'contributor', 'viewer')
    and length(trim(coalesce(auth.jwt() ->> 'email', ''))) > 0
    and exists (
      select 1
      from public.organization_invitations i
      where i.organization_id = organization_members.organization_id
        and i.status = 'pending'
        and i.expires_at > now()
        and lower(i.email) = lower(trim(auth.jwt() ->> 'email'))
        and i.role = organization_members.role
    )
  );

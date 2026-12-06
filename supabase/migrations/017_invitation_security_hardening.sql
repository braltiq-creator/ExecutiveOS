-- Forward corrective hardening for PR #13 review findings SR-01..SR-06.
-- Additive on top of 016. Does not rewrite 006/012/016 history.
--
-- Assumptions:
-- - Hosted Supabase: migration role can ALTER FUNCTION OWNER TO postgres.
-- - auth.users.email_confirmed_at is the trusted verification signal.
-- - Apply only after staging smoke; verify live grants/policies first.

-- ---------------------------------------------------------------------------
-- Shared: verified email from auth.users (fail closed → NULL)
-- ---------------------------------------------------------------------------
create or replace function public.verified_auth_email()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select lower(trim(u.email))
  from auth.users u
  where u.id = auth.uid()
    and u.email_confirmed_at is not null
    and u.email is not null
    and length(trim(u.email)) > 0;
$$;

revoke all on function public.verified_auth_email() from public;
revoke all on function public.verified_auth_email() from anon;
grant execute on function public.verified_auth_email() to authenticated;
alter function public.verified_auth_email() owner to postgres;

-- ---------------------------------------------------------------------------
-- SR-05 / SR-01: Harden lookup RPC (empty search_path, verified email, ACLs)
-- ---------------------------------------------------------------------------
create or replace function public.lookup_pending_invitation_by_code(p_code text)
returns table (
  id uuid,
  organization_id uuid,
  organization_name text,
  email text,
  role text,
  invitation_code text,
  status text,
  expires_at timestamptz,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  jwt_email text := public.verified_auth_email();
  normalized_code text := upper(trim(regexp_replace(coalesce(p_code, ''), '\s+', '', 'g')));
begin
  if auth.uid() is null or jwt_email is null or normalized_code = '' then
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
    i.status,
    i.expires_at,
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
revoke all on function public.lookup_pending_invitation_by_code(text) from anon;
grant execute on function public.lookup_pending_invitation_by_code(text) to authenticated;
alter function public.lookup_pending_invitation_by_code(text) owner to postgres;

-- Narrow pending-invite list for the caller (no organizations table SELECT needed)
create or replace function public.list_pending_invitations_for_caller()
returns table (
  id uuid,
  organization_id uuid,
  organization_name text,
  email text,
  role text,
  invitation_code text,
  status text,
  expires_at timestamptz,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  jwt_email text := public.verified_auth_email();
begin
  if auth.uid() is null or jwt_email is null then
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
    i.status,
    i.expires_at,
    i.created_at
  from public.organization_invitations i
  inner join public.organizations o
    on o.id = i.organization_id
   and o.archived_at is null
  where i.status = 'pending'
    and i.expires_at > now()
    and lower(i.email) = jwt_email
  order by i.created_at desc;
end;
$$;

revoke all on function public.list_pending_invitations_for_caller() from public;
revoke all on function public.list_pending_invitations_for_caller() from anon;
grant execute on function public.list_pending_invitations_for_caller() to authenticated;
alter function public.list_pending_invitations_for_caller() owner to postgres;

-- ---------------------------------------------------------------------------
-- SR-04: Atomic accept by code (lock invitation → membership → consume)
-- ---------------------------------------------------------------------------
create or replace function public.accept_organization_invitation_by_code(
  p_code text,
  p_display_name text default null
)
returns table (
  organization_id uuid,
  organization_name text,
  member_id uuid,
  member_role text,
  member_status text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := public.verified_auth_email();
  v_code text := upper(trim(regexp_replace(coalesce(p_code, ''), '\s+', '', 'g')));
  v_inv public.organization_invitations%rowtype;
  v_member public.organization_members%rowtype;
  v_org_name text;
  v_updated int;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;

  if v_email is null then
    raise exception 'EMAIL_NOT_VERIFIED' using errcode = '42501';
  end if;

  if v_code = '' then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  select i.*
  into v_inv
  from public.organization_invitations i
  where i.invitation_code = v_code
  for update;

  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_inv.status is distinct from 'pending' or v_inv.expires_at <= now() then
    raise exception 'INVALID_OR_EXPIRED' using errcode = '22000';
  end if;

  if lower(v_inv.email) is distinct from v_email then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if v_inv.role not in ('executive', 'manager', 'contributor', 'viewer') then
    raise exception 'INVALID_ROLE' using errcode = '22000';
  end if;

  select o.name
  into v_org_name
  from public.organizations o
  where o.id = v_inv.organization_id
    and o.archived_at is null;

  if v_org_name is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  select m.*
  into v_member
  from public.organization_members m
  where m.organization_id = v_inv.organization_id
    and m.user_id = v_uid
  for update;

  if found then
    update public.organization_members m
    set
      role = v_inv.role,
      status = 'active',
      email = v_email,
      display_name = coalesce(p_display_name, m.display_name),
      joined_at = coalesce(m.joined_at, now())
    where m.id = v_member.id
    returning m.* into v_member;
  else
    insert into public.organization_members (
      organization_id,
      user_id,
      role,
      status,
      email,
      display_name,
      joined_at,
      invited_at
    ) values (
      v_inv.organization_id,
      v_uid,
      v_inv.role,
      'active',
      v_email,
      p_display_name,
      now(),
      v_inv.created_at
    )
    returning * into v_member;
  end if;

  update public.organization_invitations i
  set
    status = 'accepted',
    accepted_at = now(),
    accepted_by = v_uid
  where i.id = v_inv.id
    and i.status = 'pending';

  get diagnostics v_updated = row_count;
  if v_updated <> 1 then
    raise exception 'ALREADY_USED' using errcode = '22000';
  end if;

  insert into public.user_organization_preferences as pref (
    user_id,
    active_organization_id,
    updated_at
  ) values (
    v_uid,
    v_inv.organization_id,
    now()
  )
  on conflict (user_id) do update
  set
    active_organization_id = excluded.active_organization_id,
    updated_at = excluded.updated_at;

  return query
  select
    v_inv.organization_id,
    v_org_name,
    v_member.id,
    v_member.role::text,
    v_member.status::text;
end;
$$;

revoke all on function public.accept_organization_invitation_by_code(text, text) from public;
revoke all on function public.accept_organization_invitation_by_code(text, text) from anon;
grant execute on function public.accept_organization_invitation_by_code(text, text) to authenticated;
alter function public.accept_organization_invitation_by_code(text, text) owner to postgres;

create or replace function public.accept_organization_invitation_by_id(
  p_invitation_id uuid,
  p_display_name text default null
)
returns table (
  organization_id uuid,
  organization_name text,
  member_id uuid,
  member_role text,
  member_status text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  select i.invitation_code
  into v_code
  from public.organization_invitations i
  where i.id = p_invitation_id;

  if v_code is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  return query
  select *
  from public.accept_organization_invitation_by_code(v_code, p_display_name);
end;
$$;

revoke all on function public.accept_organization_invitation_by_id(uuid, text) from public;
revoke all on function public.accept_organization_invitation_by_id(uuid, text) from anon;
grant execute on function public.accept_organization_invitation_by_id(uuid, text) to authenticated;
alter function public.accept_organization_invitation_by_id(uuid, text) owner to postgres;

-- ---------------------------------------------------------------------------
-- SR-01: Invitee policies require verified_auth_email()
-- ---------------------------------------------------------------------------
drop policy if exists "Invitees can read invitations sent to their email"
  on public.organization_invitations;

create policy "Invitees can read invitations sent to their email"
  on public.organization_invitations for select
  using (
    status = 'pending'
    and public.verified_auth_email() is not null
    and lower(email) = public.verified_auth_email()
  );

drop policy if exists "Invitees can accept their invitations"
  on public.organization_invitations;

-- Direct table accept path retained as defense-in-depth; preferred path is RPC.
create policy "Invitees can accept their invitations"
  on public.organization_invitations for update
  using (
    status = 'pending'
    and expires_at > now()
    and public.verified_auth_email() is not null
    and lower(email) = public.verified_auth_email()
  )
  with check (
    status = 'accepted'
    and accepted_by = auth.uid()
    and public.verified_auth_email() is not null
    and lower(email) = public.verified_auth_email()
  );

drop policy if exists "Invitees can insert membership from pending invitation"
  on public.organization_members;

create policy "Invitees can insert membership from pending invitation"
  on public.organization_members for insert
  with check (
    auth.uid() = user_id
    and role in ('executive', 'manager', 'contributor', 'viewer')
    and status = 'active'
    and public.verified_auth_email() is not null
    and exists (
      select 1
      from public.organization_invitations i
      where i.organization_id = organization_id
        and i.status = 'pending'
        and i.expires_at > now()
        and lower(i.email) = public.verified_auth_email()
        and i.role = organization_members.role
    )
  );

drop policy if exists "Invitees can activate membership from pending invitation"
  on public.organization_members;

create policy "Invitees can activate membership from pending invitation"
  on public.organization_members for update
  using (
    auth.uid() = user_id
    and public.verified_auth_email() is not null
    and exists (
      select 1
      from public.organization_invitations i
      where i.organization_id = organization_members.organization_id
        and i.status = 'pending'
        and i.expires_at > now()
        and lower(i.email) = public.verified_auth_email()
    )
  )
  with check (
    auth.uid() = user_id
    and status = 'active'
    and role in ('executive', 'manager', 'contributor', 'viewer')
    and public.verified_auth_email() is not null
    and exists (
      select 1
      from public.organization_invitations i
      where i.organization_id = organization_members.organization_id
        and i.status = 'pending'
        and i.expires_at > now()
        and lower(i.email) = public.verified_auth_email()
        and i.role = organization_members.role
    )
  );

-- ---------------------------------------------------------------------------
-- SR-03: Remove broad invitee SELECT on organizations
-- ---------------------------------------------------------------------------
drop policy if exists "Invitees can read organizations pending invitation"
  on public.organizations;

-- ---------------------------------------------------------------------------
-- SR-06: Managers/executives cannot grant or alter owner privileges
-- ---------------------------------------------------------------------------
drop policy if exists "Owners and executives can insert members"
  on public.organization_members;

create policy "Managers can insert non-owner members"
  on public.organization_members for insert
  with check (
    public.can_manage_organization_members(organization_id)
    and role in ('executive', 'manager', 'contributor', 'viewer')
  );

drop policy if exists "Owners and executives can update members"
  on public.organization_members;

create policy "Managers can update non-owner members"
  on public.organization_members for update
  using (
    public.can_manage_organization_members(organization_id)
    and role <> 'owner'
  )
  with check (
    public.can_manage_organization_members(organization_id)
    and role in ('executive', 'manager', 'contributor', 'viewer')
  );

-- Explicit owner-management flow (owners only). Executives/managers cannot
-- grant or alter owner via the manager policies above.
create policy "Owners can insert owner members"
  on public.organization_members for insert
  with check (
    public.is_organization_owner(organization_id)
    and role = 'owner'
    and status = 'active'
  );

create policy "Owners can update members including owners"
  on public.organization_members for update
  using (public.is_organization_owner(organization_id))
  with check (public.is_organization_owner(organization_id));

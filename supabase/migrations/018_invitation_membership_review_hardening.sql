-- Forward hardening for invitation and membership security.
-- Safe to apply after either the original or corrected 016/017.
-- Does not assume 016 or 017 were never applied: those versions are recorded
-- by name and are not re-executed after a file change.
--
-- Assumptions that must be confirmed on staging before merge:
-- - The migration role can ALTER FUNCTION ... OWNER TO postgres.
-- - postgres can read auth.users. verified_auth_email() errors, and callers
--   fail closed, if that read is not permitted.
-- - PostgREST table writes run as authenticated or anon. SECURITY DEFINER
--   writes run as the function owner.

-- ---------------------------------------------------------------------------
-- Verified email. Not a client RPC: nested calls run as the function owner.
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
revoke all on function public.verified_auth_email() from authenticated;
alter function public.verified_auth_email() owner to postgres;

-- ---------------------------------------------------------------------------
-- Legacy RLS helpers: fixed search_path and qualified references.
-- authenticated keeps EXECUTE because policies evaluate these as the caller.
-- ---------------------------------------------------------------------------
create or replace function public.is_active_organization_member(org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members m
    where m.organization_id = org_id
      and m.user_id = auth.uid()
      and m.status = 'active'
  );
$$;

create or replace function public.organization_member_role(org_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.role
  from public.organization_members m
  where m.organization_id = org_id
    and m.user_id = auth.uid()
    and m.status = 'active'
  limit 1;
$$;

create or replace function public.is_organization_owner(org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.organization_member_role(org_id) = 'owner';
$$;

create or replace function public.can_manage_organization_members(org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.organization_member_role(org_id) in ('owner', 'executive');
$$;

revoke all on function public.is_active_organization_member(uuid) from public;
revoke all on function public.is_active_organization_member(uuid) from anon;
grant execute on function public.is_active_organization_member(uuid) to authenticated;

revoke all on function public.organization_member_role(uuid) from public;
revoke all on function public.organization_member_role(uuid) from anon;
grant execute on function public.organization_member_role(uuid) to authenticated;

revoke all on function public.is_organization_owner(uuid) from public;
revoke all on function public.is_organization_owner(uuid) from anon;
grant execute on function public.is_organization_owner(uuid) to authenticated;

revoke all on function public.can_manage_organization_members(uuid) from public;
revoke all on function public.can_manage_organization_members(uuid) from anon;
grant execute on function public.can_manage_organization_members(uuid) to authenticated;

create or replace function public.organization_has_active_owner(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organizations o
    where o.id = p_org_id
      and o.created_by = auth.uid()
  )
  and exists (
    select 1
    from public.organization_members m
    where m.organization_id = p_org_id
      and m.role = 'owner'
      and m.status = 'active'
  );
$$;

revoke all on function public.organization_has_active_owner(uuid) from public;
revoke all on function public.organization_has_active_owner(uuid) from anon;
grant execute on function public.organization_has_active_owner(uuid) to authenticated;
alter function public.organization_has_active_owner(uuid) owner to postgres;

-- ---------------------------------------------------------------------------
-- Creator identity cannot be reassigned to bootstrap another owner.
-- ---------------------------------------------------------------------------
create or replace function public.guard_organization_created_by()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.created_by is distinct from old.created_by then
    raise exception 'ORGANIZATION_CREATOR_IMMUTABLE' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_organization_created_by() from public;
revoke all on function public.guard_organization_created_by() from anon;
revoke all on function public.guard_organization_created_by() from authenticated;
alter function public.guard_organization_created_by() owner to postgres;

drop trigger if exists guard_organization_created_by on public.organizations;

create trigger guard_organization_created_by
before update on public.organizations
for each row
execute procedure public.guard_organization_created_by();

-- ---------------------------------------------------------------------------
-- Lookup and recipient list. Drop first so either prior RETURNS TABLE shape
-- can be replaced. Results omit invitation codes.
-- ---------------------------------------------------------------------------
drop function if exists public.lookup_pending_invitation_by_code(text);

create function public.lookup_pending_invitation_by_code(p_code text)
returns table (
  id uuid,
  organization_id uuid,
  organization_name text,
  email text,
  role text,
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
  verified_email text := public.verified_auth_email();
  normalized_code text := upper(trim(regexp_replace(coalesce(p_code, ''), '\s+', '', 'g')));
begin
  if auth.uid() is null or verified_email is null or normalized_code = '' then
    return;
  end if;

  return query
  select
    i.id,
    i.organization_id,
    o.name,
    i.email,
    i.role,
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
    and lower(trim(i.email)) = verified_email
    and i.role in ('executive', 'manager', 'contributor', 'viewer');
end;
$$;

revoke all on function public.lookup_pending_invitation_by_code(text) from public;
revoke all on function public.lookup_pending_invitation_by_code(text) from anon;
grant execute on function public.lookup_pending_invitation_by_code(text) to authenticated;
alter function public.lookup_pending_invitation_by_code(text) owner to postgres;

drop function if exists public.list_pending_invitations_for_caller();

create function public.list_pending_invitations_for_caller()
returns table (
  id uuid,
  organization_id uuid,
  organization_name text,
  email text,
  role text,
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
  verified_email text := public.verified_auth_email();
begin
  if auth.uid() is null or verified_email is null then
    return;
  end if;

  return query
  select
    i.id,
    i.organization_id,
    o.name,
    i.email,
    i.role,
    i.status,
    i.expires_at,
    i.created_at
  from public.organization_invitations i
  inner join public.organizations o
    on o.id = i.organization_id
   and o.archived_at is null
  where i.status = 'pending'
    and i.expires_at > now()
    and lower(trim(i.email)) = verified_email
    and i.role in ('executive', 'manager', 'contributor', 'viewer')
  order by i.created_at desc;
end;
$$;

revoke all on function public.list_pending_invitations_for_caller() from public;
revoke all on function public.list_pending_invitations_for_caller() from anon;
grant execute on function public.list_pending_invitations_for_caller() to authenticated;
alter function public.list_pending_invitations_for_caller() owner to postgres;

-- ---------------------------------------------------------------------------
-- Atomic acceptance. Invitation row lock serializes concurrent accepts.
-- Replay fails because consumption requires status = pending.
-- ---------------------------------------------------------------------------
drop function if exists public.accept_organization_invitation_by_id(uuid, text);
drop function if exists public.accept_organization_invitation_by_code(text, text);

create function public.accept_organization_invitation_by_code(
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
  v_found boolean := false;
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

  if lower(trim(v_inv.email)) is distinct from v_email then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if v_inv.role not in ('executive', 'manager', 'contributor', 'viewer') then
    raise exception 'INVALID_ROLE' using errcode = '22000';
  end if;

  select o.name
  into v_org_name
  from public.organizations o
  where o.id = v_inv.organization_id
    and o.archived_at is null
  for share;

  if v_org_name is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  select m.*
  into v_member
  from public.organization_members m
  where m.organization_id = v_inv.organization_id
    and m.user_id = v_uid
  for update;

  v_found := found;

  if v_found and v_member.role = 'owner' then
    null;
  elsif v_found then
    update public.organization_members m
    set
      role = v_inv.role,
      status = 'active',
      email = v_email,
      display_name = coalesce(p_display_name, m.display_name),
      joined_at = coalesce(m.joined_at, now())
    where m.id = v_member.id
      and m.role <> 'owner'
    returning m.* into v_member;

    if not found then
      raise exception 'MEMBERSHIP_WRITE_FAILED' using errcode = '40001';
    end if;
  else
    begin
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
    exception
      when unique_violation then
        select m.*
        into v_member
        from public.organization_members m
        where m.organization_id = v_inv.organization_id
          and m.user_id = v_uid
        for update;

        if not found then
          raise;
        end if;

        if v_member.role is distinct from 'owner' then
          update public.organization_members m
          set
            role = v_inv.role,
            status = 'active',
            email = v_email,
            display_name = coalesce(p_display_name, m.display_name),
            joined_at = coalesce(m.joined_at, now())
          where m.id = v_member.id
            and m.role <> 'owner'
          returning m.* into v_member;

          if not found then
            raise exception 'MEMBERSHIP_WRITE_FAILED' using errcode = '40001';
          end if;
        end if;
    end;
  end if;

  if v_member.id is null then
    raise exception 'MEMBERSHIP_WRITE_FAILED' using errcode = '40001';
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

  insert into public.user_organization_preferences (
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

create function public.accept_organization_invitation_by_id(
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
  v_email text := public.verified_auth_email();
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;

  if v_email is null then
    raise exception 'EMAIL_NOT_VERIFIED' using errcode = '42501';
  end if;

  select i.invitation_code
  into v_code
  from public.organization_invitations i
  where i.id = p_invitation_id
    and lower(trim(i.email)) = v_email;

  if v_code is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  return query
  select
    accepted.organization_id,
    accepted.organization_name,
    accepted.member_id,
    accepted.member_role,
    accepted.member_status
  from public.accept_organization_invitation_by_code(v_code, p_display_name) as accepted;
end;
$$;

revoke all on function public.accept_organization_invitation_by_id(uuid, text) from public;
revoke all on function public.accept_organization_invitation_by_id(uuid, text) from anon;
grant execute on function public.accept_organization_invitation_by_id(uuid, text) to authenticated;
alter function public.accept_organization_invitation_by_id(uuid, text) owner to postgres;

-- ---------------------------------------------------------------------------
-- Write guards
-- ---------------------------------------------------------------------------
create or replace function public.guard_organization_invitation_writes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    -- auth.users deletion sets accepted_by to null. That referential update
    -- must remain possible and must not change any other invitation column.
    if tg_op = 'UPDATE'
      and old.accepted_by is not null
      and new.accepted_by is null
      and new.status is not distinct from old.status
      and new.organization_id is not distinct from old.organization_id
      and new.email is not distinct from old.email
      and new.role is not distinct from old.role
      and new.invitation_code is not distinct from old.invitation_code
      and new.invited_by is not distinct from old.invited_by
      and new.expires_at is not distinct from old.expires_at
      and new.created_at is not distinct from old.created_at
      and new.accepted_at is not distinct from old.accepted_at
    then
      return new;
    end if;

    if tg_op = 'UPDATE' then
      if new.status is distinct from 'accepted'
        or old.status is distinct from 'pending'
        or new.organization_id is distinct from old.organization_id
        or new.email is distinct from old.email
        or new.role is distinct from old.role
        or new.invitation_code is distinct from old.invitation_code
        or new.invited_by is distinct from old.invited_by
        or new.expires_at is distinct from old.expires_at
        or new.created_at is distinct from old.created_at
        or new.accepted_by is distinct from auth.uid()
        or new.accepted_at is null
      then
        raise exception 'INVITATION_ACCEPTANCE_INVALID' using errcode = '42501';
      end if;
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status is distinct from 'pending'
      or new.accepted_at is not null
      or new.accepted_by is not null
      or new.invited_by is distinct from auth.uid()
      or new.role not in ('executive', 'manager', 'contributor', 'viewer')
    then
      raise exception 'INVITATION_INSERT_INVALID' using errcode = '42501';
    end if;
    return new;
  end if;

  if old.organization_id is distinct from new.organization_id
    or old.email is distinct from new.email
    or old.role is distinct from new.role
    or old.invitation_code is distinct from new.invitation_code
    or old.invited_by is distinct from new.invited_by
    or old.expires_at is distinct from new.expires_at
    or old.created_at is distinct from new.created_at
    or old.accepted_at is distinct from new.accepted_at
    or old.accepted_by is distinct from new.accepted_by
  then
    raise exception 'INVITATION_IMMUTABLE_FIELD' using errcode = '42501';
  end if;

  if old.status is distinct from 'pending' or new.status is distinct from 'revoked' then
    raise exception 'INVITATION_UPDATE_DENIED' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_organization_invitation_writes() from public;
revoke all on function public.guard_organization_invitation_writes() from anon;
revoke all on function public.guard_organization_invitation_writes() from authenticated;
alter function public.guard_organization_invitation_writes() owner to postgres;

drop trigger if exists guard_organization_invitation_writes
  on public.organization_invitations;

create trigger guard_organization_invitation_writes
before insert or update on public.organization_invitations
for each row
execute procedure public.guard_organization_invitation_writes();

create or replace function public.guard_organization_member_writes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if current_user in ('authenticated', 'anon') and old.role = 'owner' then
      raise exception 'OWNER_MEMBERSHIP_PROTECTED' using errcode = '42501';
    end if;
    return old;
  end if;

  if current_user not in ('authenticated', 'anon') then
    if tg_op = 'UPDATE' and old.role = 'owner' and (
      new.role is distinct from 'owner'
      or new.status is distinct from old.status
      or new.user_id is distinct from old.user_id
      or new.organization_id is distinct from old.organization_id
    ) then
      raise exception 'OWNER_MEMBERSHIP_PROTECTED' using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and old.role is distinct from 'owner' and new.role = 'owner' then
      raise exception 'OWNER_MEMBERSHIP_PROTECTED' using errcode = '42501';
    end if;
    if tg_op = 'INSERT' and new.role = 'owner' then
      raise exception 'MEMBERSHIP_INSERT_DENIED' using errcode = '42501';
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    if not (
      new.user_id = auth.uid()
      and new.role = 'owner'
      and new.status = 'active'
      and exists (
        select 1
        from public.organizations o
        where o.id = new.organization_id
          and o.created_by = auth.uid()
          and o.archived_at is null
      )
      and not public.organization_has_active_owner(new.organization_id)
    ) then
      raise exception 'MEMBERSHIP_INSERT_DENIED' using errcode = '42501';
    end if;
    return new;
  end if;

  if new.organization_id is distinct from old.organization_id
    or new.user_id is distinct from old.user_id
  then
    raise exception 'MEMBERSHIP_IDENTITY_IMMUTABLE' using errcode = '42501';
  end if;

  if old.role = 'owner' or new.role = 'owner' then
    raise exception 'OWNER_MEMBERSHIP_PROTECTED' using errcode = '42501';
  end if;

  if new.role not in ('executive', 'manager', 'contributor', 'viewer') then
    raise exception 'MEMBERSHIP_ROLE_INVALID' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_organization_member_writes() from public;
revoke all on function public.guard_organization_member_writes() from anon;
revoke all on function public.guard_organization_member_writes() from authenticated;
alter function public.guard_organization_member_writes() owner to postgres;

drop trigger if exists guard_organization_member_writes
  on public.organization_members;

create trigger guard_organization_member_writes
before insert or update or delete on public.organization_members
for each row
execute procedure public.guard_organization_member_writes();

-- ---------------------------------------------------------------------------
-- Converge policies. Drop every known invitation/membership write policy that
-- could OR-combine with the intended end state, then recreate only those.
-- ---------------------------------------------------------------------------
drop policy if exists "Invitees can read invitations sent to their email"
  on public.organization_invitations;
drop policy if exists "Invitees can accept their invitations"
  on public.organization_invitations;
drop policy if exists "Anyone authenticated can read invitation by code lookup"
  on public.organization_invitations;
drop policy if exists "Managers can read organization invitations"
  on public.organization_invitations;
drop policy if exists "Managers can create invitations"
  on public.organization_invitations;
drop policy if exists "Managers can update invitations"
  on public.organization_invitations;
drop policy if exists "Owners can read organization invitations"
  on public.organization_invitations;
drop policy if exists "Owners can create invitations"
  on public.organization_invitations;
drop policy if exists "Owners can revoke pending invitations"
  on public.organization_invitations;

create policy "Owners can read organization invitations"
  on public.organization_invitations for select
  using (public.is_organization_owner(organization_id));

create policy "Owners can create invitations"
  on public.organization_invitations for insert
  with check (
    public.is_organization_owner(organization_id)
    and invited_by = auth.uid()
    and status = 'pending'
    and accepted_at is null
    and accepted_by is null
    and role in ('executive', 'manager', 'contributor', 'viewer')
  );

create policy "Owners can revoke pending invitations"
  on public.organization_invitations for update
  using (
    public.is_organization_owner(organization_id)
    and status = 'pending'
  )
  with check (
    public.is_organization_owner(organization_id)
    and status = 'revoked'
  );

drop policy if exists "Users can insert own membership when accepting invite"
  on public.organization_members;
drop policy if exists "Users can update own membership when accepting invite"
  on public.organization_members;
drop policy if exists "Invitees can insert membership from pending invitation"
  on public.organization_members;
drop policy if exists "Invitees can activate membership from pending invitation"
  on public.organization_members;
drop policy if exists "Owners and executives can insert members"
  on public.organization_members;
drop policy if exists "Owners and executives can update members"
  on public.organization_members;
drop policy if exists "Managers can insert non-owner members"
  on public.organization_members;
drop policy if exists "Managers can update non-owner members"
  on public.organization_members;
drop policy if exists "Owners can insert owner members"
  on public.organization_members;
drop policy if exists "Owners can update members including owners"
  on public.organization_members;
drop policy if exists "Owners can insert non-owner members"
  on public.organization_members;
drop policy if exists "Owners can update non-owner members"
  on public.organization_members;
drop policy if exists "Owners can delete members"
  on public.organization_members;
drop policy if exists "Owners can delete non-owner members"
  on public.organization_members;
drop policy if exists "Creators can insert own owner membership"
  on public.organization_members;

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
    and not public.organization_has_active_owner(organization_id)
  );

create policy "Owners can update non-owner members"
  on public.organization_members for update
  using (
    public.is_organization_owner(organization_id)
    and role <> 'owner'
  )
  with check (
    public.is_organization_owner(organization_id)
    and role in ('executive', 'manager', 'contributor', 'viewer')
  );

create policy "Owners can delete non-owner members"
  on public.organization_members for delete
  using (
    public.is_organization_owner(organization_id)
    and role <> 'owner'
  );

drop policy if exists "Invitees can read organizations pending invitation"
  on public.organizations;

-- PA-04 / PA-05: Invitation and membership least-privilege hardening.
-- Additive corrective migration. Does not rewrite 006/012.
--
-- Direct invitation acceptance is not granted here. Acceptance is completed
-- by the SECURITY DEFINER RPCs introduced in 017.
--
-- Before applying, verify live policies/grants match repository expectations.
-- Do not assume this file alone reflects live database state until applied.

-- ---------------------------------------------------------------------------
-- 1) Recipient-scoped code lookup. Does not return the invitation code.
--    Drop first so a previously applied RETURNS TABLE shape can be replaced.
--    CREATE OR REPLACE cannot change result columns. 017 drops and recreates
--    this function again with the same shape and the shared verified-email helper.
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
  verified_email text;
  normalized_code text := upper(trim(regexp_replace(coalesce(p_code, ''), '\s+', '', 'g')));
begin
  if auth.uid() is null then
    return;
  end if;

  select lower(trim(u.email))
    into verified_email
  from auth.users u
  where u.id = auth.uid()
    and u.email_confirmed_at is not null
    and u.email is not null
    and length(trim(u.email)) > 0;

  if verified_email is null or verified_email = '' or normalized_code = '' then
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

-- ---------------------------------------------------------------------------
-- 2) Remove open invitation enumeration and recipient table reads.
--    Recipients list invitations through the 017 RPC, not table SELECT.
-- ---------------------------------------------------------------------------
drop policy if exists "Anyone authenticated can read invitation by code lookup"
  on public.organization_invitations;

drop policy if exists "Invitees can read invitations sent to their email"
  on public.organization_invitations;

drop policy if exists "Invitees can accept their invitations"
  on public.organization_invitations;

drop policy if exists "Invitees can read organizations pending invitation"
  on public.organizations;

-- ---------------------------------------------------------------------------
-- 3) Membership: remove unconstrained self INSERT/UPDATE and direct invitee
--    acceptance writes. Preserve only first-owner bootstrap.
-- ---------------------------------------------------------------------------
drop policy if exists "Users can insert own membership when accepting invite"
  on public.organization_members;

drop policy if exists "Users can update own membership when accepting invite"
  on public.organization_members;

drop policy if exists "Invitees can insert membership from pending invitation"
  on public.organization_members;

drop policy if exists "Invitees can activate membership from pending invitation"
  on public.organization_members;

drop policy if exists "Creators can insert own owner membership"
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

-- MATIG LeadManager: Team & Permissions (idempotent).
-- Run in Supabase SQL Editor, project olsbfenohvyobmygkkuq.
-- Lets Admin create team profiles in the tool (role + permissions) and lets
-- every team member read the team list, so all created users show in the
-- Assign reviewer dropdown. No service-role key needed in Cloudflare:
-- the login is created through Supabase Auth sign-up, the profile row is
-- inserted by the Admin under these policies.

-- Is the caller an Admin (or the secret owner)?
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path=public as $$
  select exists(select 1 from profiles p where p.id=auth.uid() and (p.role='admin' or p.is_owner_secret))
$$;

-- Team list: any provisioned team member can read profiles (names, emails,
-- roles) so the assign dropdown is complete for everyone.
drop policy if exists "own profile read" on profiles;
drop policy if exists "team profile read" on profiles;
create policy "team profile read" on profiles for select to authenticated
  using(public.is_team());

-- Only Admin creates team profiles. A profile can never be created as the
-- secret owner from the tool.
drop policy if exists "admin profile insert" on profiles;
create policy "admin profile insert" on profiles for insert to authenticated
  with check(public.is_admin() and is_owner_secret=false);

-- Own profile, or Admin managing a team profile (role/permissions).
drop policy if exists "own profile update" on profiles;
drop policy if exists "own or admin profile update" on profiles;
create policy "own or admin profile update" on profiles for update to authenticated
  using(id=auth.uid() or public.is_admin())
  with check(id=auth.uid() or public.is_admin());

-- Guard update: non-admin users still cannot change email/role/permissions/
-- is_owner_secret on their own row; Admin can manage team rows but nobody
-- can grant or remove secret-owner through the tool.
create or replace function public.guard_profile_fields() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is not null and not public.is_owner_secret() then
    if not public.is_admin() then
      new.email := old.email;
      new.role := old.role;
      new.permissions := old.permissions;
    end if;
    new.is_owner_secret := old.is_owner_secret;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists guard_profile_fields on profiles;
create trigger guard_profile_fields before update on profiles
  for each row execute function public.guard_profile_fields();

-- MATIG LeadManager: Settings / My Profile (idempotent).
-- Run in Supabase SQL Editor, project olsbfenohvyobmygkkuq.
-- Adds profile fields, own-profile update policy (protected fields guarded),
-- and the public-read "avatars" storage bucket for profile pictures.
alter table profiles add column if not exists phone text;
alter table profiles add column if not exists title text;
alter table profiles add column if not exists bio text;
alter table profiles add column if not exists avatar_url text;
alter table profiles add column if not exists updated_at timestamptz default now();

-- A signed-in user may update only their own profile row.
drop policy if exists "own profile update" on profiles;
create policy "own profile update" on profiles for update to authenticated
  using(id=auth.uid()) with check(id=auth.uid());

-- Guard: non-owner users cannot change email/role/permissions/is_owner_secret
-- even with a direct API call. Service role (auth.uid() is null) is exempt.
create or replace function public.guard_profile_fields() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is not null and not public.is_owner_secret() then
    new.email := old.email;
    new.role := old.role;
    new.permissions := old.permissions;
    new.is_owner_secret := old.is_owner_secret;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists guard_profile_fields on profiles;
create trigger guard_profile_fields before update on profiles
  for each row execute function public.guard_profile_fields();

-- Profile pictures: public read, each user writes only their own folder
-- (avatars/<profile-id>/...).
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('avatars','avatars',true,5242880,array['image/png','image/jpeg','image/webp','image/gif'])
on conflict(id) do update set public=true,file_size_limit=5242880;

drop policy if exists "avatars public read" on storage.objects;
create policy "avatars public read" on storage.objects for select to public
  using(bucket_id='avatars');
drop policy if exists "avatars own insert" on storage.objects;
create policy "avatars own insert" on storage.objects for insert to authenticated
  with check(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "avatars own update" on storage.objects;
create policy "avatars own update" on storage.objects for update to authenticated
  using(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text)
  with check(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "avatars own delete" on storage.objects;
create policy "avatars own delete" on storage.objects for delete to authenticated
  using(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);

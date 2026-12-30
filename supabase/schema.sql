-- MATIG Lead Manager schema v2 (idempotent). Run in Supabase SQL Editor, project olsbfenohvyobmygkkuq.
-- Then: Auth > Users > create owner user; insert profile row (see README) with is_owner_secret=true.
create extension if not exists pgcrypto;
do $$ begin create type app_role as enum ('admin','semi_admin','manager','employee'); exception when duplicate_object then null; end $$;
do $$ begin create type lead_status as enum ('new','researched','draft_ready','assigned','approved','sent','replied','meeting','client','declined'); exception when duplicate_object then null; end $$;
create table if not exists profiles(id uuid primary key references auth.users(id) on delete cascade,email text unique not null,full_name text,role app_role not null default 'employee',permissions jsonb not null default '{}',is_owner_secret boolean not null default false,created_at timestamptz default now());
create table if not exists leads(id uuid primary key default gen_random_uuid(),company text not null,website text,country text,service text,score int default 0,status lead_status default 'new',pain_evidence text,contact text,decision_maker text,source text,added_by text not null default 'Muhammad Mehboob - Project Manager',assigned_reviewer uuid references profiles(id),reviewer_name text,external_key text unique,created_at timestamptz default now(),updated_at timestamptz default now());
create table if not exists drafts(id uuid primary key default gen_random_uuid(),lead_id uuid references leads(id) on delete cascade,subject text,body text,channel text default 'email',status text default 'draft_ready',approved_by uuid references profiles(id),approved_at timestamptz,created_at timestamptz default now(),unique(lead_id,channel));
create table if not exists email_accounts(id uuid primary key default gen_random_uuid(),owner_profile uuid references profiles(id),provider text check(provider in ('zoho','google')),email text unique not null,oauth_ref text,connected_at timestamptz);
create table if not exists messages(id uuid primary key default gen_random_uuid(),lead_id uuid references leads(id),draft_id uuid references drafts(id),sender_account uuid references email_accounts(id),channel text,direction text,subject text,body text,sent_at timestamptz,replied_at timestamptz,external_id text);
create table if not exists followups(id uuid primary key default gen_random_uuid(),lead_id uuid references leads(id),due_at timestamptz,kind text,status text default 'pending',draft_id uuid references drafts(id));
create table if not exists integrations(id uuid primary key default gen_random_uuid(),provider text unique,connected boolean default false,oauth_ref text,settings jsonb default '{}');
create table if not exists meetings(id uuid primary key default gen_random_uuid(),lead_id uuid references leads(id),title text,starts_at timestamptz,deadline_at timestamptz,notes text,status text default 'booked');
create table if not exists feedback(id uuid primary key default gen_random_uuid(),profile_id uuid references profiles(id),kind text,body text,status text default 'open',reply text,created_at timestamptz default now());
create table if not exists activity_logs(id uuid primary key default gen_random_uuid(),profile_id uuid references profiles(id),action text,entity text,entity_id text,active_seconds int default 0,idle_seconds int default 0,expected_seconds int,created_at timestamptz default now());
alter table leads add column if not exists reviewer_name text;
alter table leads add column if not exists external_key text;
create unique index if not exists leads_external_key_uidx on leads(external_key) where external_key is not null;
alter table profiles enable row level security;
alter table leads enable row level security;
alter table drafts enable row level security;
alter table messages enable row level security;
alter table activity_logs enable row level security;
alter table email_accounts enable row level security;
alter table followups enable row level security;
alter table integrations enable row level security;
alter table meetings enable row level security;
alter table feedback enable row level security;
-- Helper: is the caller a provisioned team profile / the secret owner?
create or replace function public.is_team() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from profiles p where p.id=auth.uid()) $$;
create or replace function public.is_owner_secret() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from profiles p where p.id=auth.uid() and p.is_owner_secret) $$;
drop policy if exists "team read leads" on leads;
drop policy if exists "team write leads" on leads;
drop policy if exists "owner secret activity" on activity_logs;
drop policy if exists "team leads" on leads;
create policy "team leads" on leads for all to authenticated using(public.is_team()) with check(public.is_team());
drop policy if exists "team drafts" on drafts;
create policy "team drafts" on drafts for all to authenticated using(public.is_team()) with check(public.is_team());
drop policy if exists "team messages" on messages;
create policy "team messages" on messages for all to authenticated using(public.is_team()) with check(public.is_team());
drop policy if exists "team followups" on followups;
create policy "team followups" on followups for all to authenticated using(public.is_team()) with check(public.is_team());
drop policy if exists "team meetings" on meetings;
create policy "team meetings" on meetings for all to authenticated using(public.is_team()) with check(public.is_team());
drop policy if exists "team feedback" on feedback;
create policy "team feedback" on feedback for all to authenticated using(public.is_team()) with check(public.is_team());
drop policy if exists "team integrations read" on integrations;
create policy "team integrations read" on integrations for select to authenticated using(public.is_team());
drop policy if exists "team email accounts read" on email_accounts;
create policy "team email accounts read" on email_accounts for select to authenticated using(public.is_team());
drop policy if exists "own profile read" on profiles;
create policy "own profile read" on profiles for select to authenticated using(id=auth.uid() or public.is_owner_secret());
-- Secret tracking: ONLY owner_secret can read. Team can insert own heartbeat, cannot read any.
drop policy if exists "activity insert own" on activity_logs;
create policy "activity insert own" on activity_logs for insert to authenticated with check(profile_id=auth.uid());
drop policy if exists "activity owner read" on activity_logs;
create policy "activity owner read" on activity_logs for select to authenticated using(public.is_owner_secret());
insert into integrations(provider) values('zoho'),('google'),('linkedin'),('facebook'),('instagram'),('website'),('hunter'),('apollo'),('sheets'),('google_calendar'),('zoom'),('teams') on conflict(provider) do nothing;
insert into email_accounts(provider,email) values('zoho','mehboob@matigtechnologix.online') on conflict(email) do nothing;

-- Settings / My Profile (see supabase/migrations/20261230_profile_settings.sql)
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

-- Owner access tracking: see supabase/migrations/20261230_access_alerts.sql

-- MATIG Lead Manager schema, Supabase project olsbfenohvyobmygkkuq
create extension if not exists pgcrypto;
create type app_role as enum ('admin','semi_admin','manager','employee');
create type lead_status as enum ('new','researched','draft_ready','assigned','approved','sent','replied','meeting','client','declined');
create table if not exists profiles(id uuid primary key references auth.users(id) on delete cascade,email text unique not null,full_name text,role app_role not null default 'employee',permissions jsonb not null default '{}',is_owner_secret boolean not null default false,created_at timestamptz default now());
create table if not exists leads(id uuid primary key default gen_random_uuid(),company text not null,website text,country text,service text,score int default 0,status lead_status default 'new',pain_evidence text,contact text,decision_maker text,source text,added_by text not null default 'Muhammad Mehboob - Project Manager',assigned_reviewer uuid references profiles(id),created_at timestamptz default now(),updated_at timestamptz default now());
create table if not exists drafts(id uuid primary key default gen_random_uuid(),lead_id uuid references leads(id) on delete cascade,subject text,body text,channel text default 'email',status text default 'draft_ready',approved_by uuid references profiles(id),approved_at timestamptz,created_at timestamptz default now());
create table if not exists email_accounts(id uuid primary key default gen_random_uuid(),owner_profile uuid references profiles(id),provider text check(provider in ('zoho','google')),email text unique not null,oauth_ref text,connected_at timestamptz);
create table if not exists messages(id uuid primary key default gen_random_uuid(),lead_id uuid references leads(id),draft_id uuid references drafts(id),sender_account uuid references email_accounts(id),channel text,direction text,subject text,body text,sent_at timestamptz,replied_at timestamptz,external_id text);
create table if not exists followups(id uuid primary key default gen_random_uuid(),lead_id uuid references leads(id),due_at timestamptz,kind text,status text default 'pending',draft_id uuid references drafts(id));
create table if not exists integrations(id uuid primary key default gen_random_uuid(),provider text unique,connected boolean default false,oauth_ref text,settings jsonb default '{}');
create table if not exists meetings(id uuid primary key default gen_random_uuid(),lead_id uuid references leads(id),title text,starts_at timestamptz,deadline_at timestamptz,notes text,status text default 'booked');
create table if not exists feedback(id uuid primary key default gen_random_uuid(),profile_id uuid references profiles(id),kind text,body text,status text default 'open',reply text,created_at timestamptz default now());
create table if not exists activity_logs(id uuid primary key default gen_random_uuid(),profile_id uuid references profiles(id),action text,entity text,entity_id text,active_seconds int default 0,idle_seconds int default 0,expected_seconds int,created_at timestamptz default now());
alter table profiles enable row level security;alter table leads enable row level security;alter table drafts enable row level security;alter table messages enable row level security;alter table activity_logs enable row level security;
-- Policies: authenticated team can read leads; only owner_secret can read activity_logs.
create policy "team read leads" on leads for select to authenticated using(true);
create policy "team write leads" on leads for all to authenticated using(true) with check(true);
create policy "owner secret activity" on activity_logs for select to authenticated using(exists(select 1 from profiles p where p.id=auth.uid() and p.is_owner_secret));
insert into integrations(provider) values('zoho'),('google'),('linkedin'),('facebook'),('instagram'),('website'),('hunter'),('apollo'),('sheets') on conflict(provider) do nothing;

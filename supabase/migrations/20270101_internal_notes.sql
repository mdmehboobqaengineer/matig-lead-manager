create table if not exists internal_notes(id uuid primary key default gen_random_uuid(),lead_id uuid references leads(id) on delete cascade,author_id uuid references profiles(id),assigner_id uuid references profiles(id),context text default 'lead',body text not null,created_at timestamptz default now());
alter table internal_notes enable row level security;
drop policy if exists internal_notes_read on internal_notes;
create policy internal_notes_read on internal_notes for select to authenticated using (author_id=auth.uid() or assigner_id=auth.uid() or exists(select 1 from profiles where id=auth.uid() and (role='admin' or is_owner_secret)));
drop policy if exists internal_notes_insert on internal_notes;
create policy internal_notes_insert on internal_notes for insert to authenticated with check (author_id=auth.uid());
grant select,insert on internal_notes to authenticated;
alter type app_role add value if not exists 'super_admin';

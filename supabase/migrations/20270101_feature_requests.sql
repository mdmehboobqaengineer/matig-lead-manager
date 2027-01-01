create table if not exists feature_requests(id uuid primary key default gen_random_uuid(),requester_id uuid references profiles(id),title text not null,details text,status text default 'pending',assigned_admin_id uuid references profiles(id),decision_reason text,decided_by uuid references profiles(id),created_at timestamptz default now(),updated_at timestamptz default now());
alter table feature_requests enable row level security;
drop policy if exists feature_requests_read on feature_requests;
create policy feature_requests_read on feature_requests for select to authenticated using (requester_id=auth.uid() or assigned_admin_id=auth.uid() or exists(select 1 from profiles where id=auth.uid() and role in ('admin','super_admin')));
drop policy if exists feature_requests_insert on feature_requests;
create policy feature_requests_insert on feature_requests for insert to authenticated with check (requester_id=auth.uid());
drop policy if exists feature_requests_update on feature_requests;
create policy feature_requests_update on feature_requests for update to authenticated using (exists(select 1 from profiles where id=auth.uid() and role in ('admin','super_admin')));
grant select,insert,update on feature_requests to authenticated;

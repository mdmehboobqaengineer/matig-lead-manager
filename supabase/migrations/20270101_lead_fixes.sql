alter table leads add column if not exists decision_maker text;
alter table leads add column if not exists urgent_research_status text default 'none';
alter table leads add column if not exists delete_requested_by uuid references profiles(id);
alter table leads add column if not exists delete_admin_approved boolean default false;
alter table leads add column if not exists delete_super_approved boolean default false;
alter table leads add column if not exists deleted_at timestamptz;
alter table internal_notes add column if not exists visibility text default 'assigner_admin';
alter table internal_notes add column if not exists visible_to uuid references profiles(id);

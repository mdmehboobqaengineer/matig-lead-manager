-- MATIG LeadManager: owner access tracking (idempotent).
-- Records tool opens, login attempts/results, restored sessions, sections
-- viewed and leads opened. Full details are owner-only in activity_logs.
-- No alerts are sent; Mehboob asks Javira when he wants the report.

alter table activity_logs add column if not exists metadata jsonb not null default '{}'::jsonb;

grant usage on schema public to anon, authenticated;
grant insert on activity_logs to anon;

-- Before login there is no profile yet. Allow only the three pre-login
-- events, always with profile_id null. Passwords are never stored.
drop policy if exists "activity insert prelogin" on activity_logs;
create policy "activity insert prelogin" on activity_logs
  for insert to anon
  with check(profile_id is null and action in ('app_open','login_attempt','login_failed'));

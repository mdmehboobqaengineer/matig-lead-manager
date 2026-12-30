# MATIG LeadManager

![MATIG LeadManager](public/logo.svg)
Credit in tool: **Muhammad Mehboob - Project Manager** (no other name).
Live: https://matig-lead-manager.matig.workers.dev/ (Cloudflare Workers + OpenNext, free workers.dev; domain later)
Supabase project: `matig-lead-manager` ref `olsbfenohvyobmygkkuq` (Singapore).

## Real-build setup order (secure, no secrets in chat/git)
1. Supabase Dashboard > SQL Editor: run `supabase/schema.sql`.
2. Supabase Auth > Users: create owner user (Mehboob email + password he sets).
3. SQL Editor: insert owner profile (replace UUID/email):
   `insert into profiles(id,email,full_name,role,is_owner_secret) values('<auth-user-uuid>','<owner-email>','Muhammad Mehboob','admin',true);`
   Secret activity is readable ONLY by `is_owner_secret` (RLS + API 404 for others, incl. Admin).
4. Supabase Settings > API: copy publishable/anon key into Cloudflare Worker env
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` (never chat, never git). Login and all API
   routes run as the signed-in user (anon key + user JWT) under Row Level
   Security, so the service-role key is NOT required in Cloudflare. It is
   only used locally for the one-off import below and any future guarded
   admin operation, which must refuse when it is not configured.
5. Import leads (payload kept outside public repo):
   `SUPABASE_SERVICE_ROLE_KEY=... node scripts/import-leads.mjs /path/leads-import-429.json`
   Imports 429 Sprint Tracker leads + top-15 drafts, upsert by external_key.
6. Zoho: connect OAuth, set `ZOHO_ACCOUNT_ID` + `ZOHO_ACCESS_TOKEN` as Cloudflare secrets.
   `OUTREACH_LIVE=false` = Send is TEST ONLY to `ZOHO_TEST_TO` (Mehboob inbox). No outreach until DKIM fixed + exact approval; then set true.
7. Team: run `supabase/migrations/20261230_team_permissions.sql` once, then Admin
   creates users in Team & Permissions (name, email, temporary password, role,
   permissions). Every created user appears in the Assign reviewer dropdown.
   No service-role key is required; if `SUPABASE_SERVICE_ROLE_KEY` is set in
   Cloudflare it is used instead and emails are pre-confirmed.

## Features
Login gate (no public access), Supabase-backed leads/manual add, search, assign reviewer,
draft edit, approve with 5-second confirm/cancel, sender select (multiple Zoho/Google),
guarded Zoho send, replies/follow-ups/meetings sections, Integrations page,
roles/permissions, feedback/bugs, secret owner activity tracking (active/idle heartbeat).

## Deploy
Workers Builds: build `npx opennextjs-cloudflare build`, deploy `npx wrangler deploy`.

## Settings / My Profile
Settings section stores profile data (name, phone, title, bio, profile
picture; email = login and role are read-only, role assigned by Admin) and
shows the picture in the sidebar. Run
`supabase/migrations/20261230_profile_settings.sql` once in the SQL Editor:
it adds the profile columns, own-profile update policy with protected-field
guard, and the public-read `avatars` storage bucket (each user uploads only
to their own folder). Until that migration runs, saves fall back to the
login's auth metadata and pictures to a resized in-profile image, so the
section still works and persists after refresh; columns/storage take over
automatically once the migration is applied.

## Team & Permissions
Admin creates team profiles in the tool with role
(admin/semi_admin/manager/employee) and permissions (approve, assign, send,
manage team, view activity), and can change them later in the same section.
Created users sign in with their email + the temporary password Admin set
(one email confirmation first if Supabase email confirmation is on and no
service-role key is configured), and all of them show in the Assign reviewer
dropdown. Requires the one-time team migration above (team can read profiles;
Admin can insert/update them; secret-owner can never be granted in the tool).
Save feedback in the UI is a small auto-clearing "Saved ✓" indicator only.

## Owner access tracking
Run `supabase/migrations/20261230_access_alerts.sql` once. The tool then records opens, login attempts/results, restored sessions, sections viewed and leads opened with approximate IP city/country and device/browser. Full details are visible only to the secret owner in Team & Permissions > Owner Activity. No alerts are sent; Mehboob asks Javira when he wants the report. If the CEO uses Mehboob's login, activity shows Mehboob's profile, so time/device/location are the only clues separating their sessions.

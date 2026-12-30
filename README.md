# MATIG Lead Manager

Owner credit everywhere: **Muhammad Mehboob - Project Manager**

## Stack
Next.js + TypeScript, Supabase PostgreSQL/Auth (project `matig-lead-manager`, ref `olsbfenohvyobmygkkuq`, Singapore), Cloudflare hosting/domain later.

## Run
```bash
npm install
cp .env.example .env.local
npm run dev
npm run build
```

## Database
Run `supabase/schema.sql` in Supabase SQL Editor. Add anon key to `NEXT_PUBLIC_SUPABASE_ANON_KEY`; service role key only in server env, never chat/GitHub.

## Features in MVP
Dashboard, leads, manual add, approval queue with assign reviewer, 5-second approve confirmation/edit cancel, sender select (multiple Zoho/Google), Send via Zoho API stub until OAuth connected, replies/follow-ups, meetings/deadlines, team roles Admin/Semi-Admin/Manager/Employee, Integrations page (Zoho, Google, LinkedIn, Facebook, Instagram, website, Hunter, Apollo, Sheets), feedback/bugs, secret owner activity tracking hidden by RLS `is_owner_secret`.

## Deploy — Cloudflare Workers + OpenNext
GitHub repo `mdmehboobqaengineer/matig-lead-manager` connected to Cloudflare Workers (not Pages).
- Build command: `npm run deploy` (runs `opennextjs-cloudflare build && opennextjs-cloudflare deploy`), or in Workers Builds use build `npx opennextjs-cloudflare build` and deploy `npx opennextjs-cloudflare deploy`.
- Worker name `matig-lead-manager` in `wrangler.jsonc`; entry `.open-next/worker.js`, assets `.open-next/assets`.
- Local Workers preview: `npm run preview`. Typegen: `npm run cf-typegen`.
- Env vars/secrets set in Cloudflare Workers settings, never committed. Domain later e.g. `leads.matigtechnologix.online`; free `workers.dev` works without a domain.

## Blockers to go live
Supabase anon/service keys from dashboard, run schema SQL, GitHub repo creation/access, Cloudflare project deploy approval, Zoho/Google OAuth credentials in env.

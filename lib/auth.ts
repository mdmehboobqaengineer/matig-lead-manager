import {userClient,supabaseUrl,supabaseAnonKey} from './supabase';
import {createClient} from '@supabase/supabase-js';
// Verify the bearer JWT against Supabase Auth, then load the caller's own
// profile through RLS (anon key + user JWT). No service-role key required:
// a login with no team profile is refused, and every later query in the
// route runs as this user under the table policies.
export async function requireProfile(req:Request){
  const auth=req.headers.get('authorization')||'';
  const token=auth.replace(/^Bearer\s+/i,'');
  if(!token) return {error:'Not signed in',status:401 as const};
  if(!supabaseAnonKey) return {error:'Supabase login not configured yet: add NEXT_PUBLIC_SUPABASE_ANON_KEY in Cloudflare env',status:503 as const};
  const anon=createClient(supabaseUrl,supabaseAnonKey,{auth:{persistSession:false}});
  const {data,error}=await anon.auth.getUser(token);
  if(error||!data.user) return {error:'Invalid session',status:401 as const};
  const db=userClient(token);
  if(!db) return {error:'Supabase login not configured yet: add NEXT_PUBLIC_SUPABASE_ANON_KEY in Cloudflare env',status:503 as const};
  const {data:profile,error:perr}=await db.from('profiles').select('*').eq('id',data.user.id).single();
  if(perr||!profile) return {error:'No team profile provisioned for this login',status:403 as const};
  // Settings fields live in profile columns once the migration runs; until
  // then /api/profile stores them in permissions.profile_settings so saves
  // still persist across refresh. Columns win when present.
  const extra={...((data.user.user_metadata||{}).profile_settings||{}),...((profile.permissions&&profile.permissions.profile_settings)||{})};
  const normalized={...profile,full_name:profile.full_name||extra.full_name||null,phone:profile.phone??extra.phone??null,title:profile.title??extra.title??null,bio:profile.bio??extra.bio??null,avatar_url:profile.avatar_url??extra.avatar_url??null};
  return {user:data.user,profile:normalized,db};
}

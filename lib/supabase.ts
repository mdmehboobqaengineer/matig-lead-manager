import {createClient,SupabaseClient} from '@supabase/supabase-js';
export const supabaseUrl=process.env.NEXT_PUBLIC_SUPABASE_URL||process.env.SUPABASE_URL||'https://olsbfenohvyobmygkkuq.supabase.co';
// Cloudflare Worker runtime vars are not inlined into the browser bundle,
// so the public anon key is served to the browser via /api/config.
export const supabaseAnonKey=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||process.env.SUPABASE_ANON_KEY||'';
let client:SupabaseClient|null=null;
export function browserClient(url?:string,anonKey?:string):SupabaseClient|null{
  const key=anonKey||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||'';
  if(!key) return null;
  if(!client) client=createClient(url||supabaseUrl,key,{
    auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'matig-leadmanager-auth'}
  });
  return client;
}
// Server API client for a signed-in user: anon key + the user's own JWT.
// Every query then runs under Row Level Security as that user, so login and
// leads never need the service-role key in Cloudflare env.
export function userClient(accessToken:string):SupabaseClient|null{
  if(!supabaseAnonKey||!accessToken) return null;
  return createClient(supabaseUrl,supabaseAnonKey,{
    auth:{persistSession:false,autoRefreshToken:false},
    global:{headers:{Authorization:`Bearer ${accessToken}`}}
  });
}
// Optional, only for future guarded admin operations (e.g. provisioning team
// logins). Nothing in login/leads/meetings/send requires it; when it is not
// configured those admin ops must refuse, never fall back to open access.
export function serviceClient():SupabaseClient|null{
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!key) return null;
  return createClient(supabaseUrl,key,{auth:{persistSession:false}});
}

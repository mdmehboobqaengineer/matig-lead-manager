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
export function serviceClient():SupabaseClient|null{
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!key) return null;
  return createClient(supabaseUrl,key,{auth:{persistSession:false}});
}

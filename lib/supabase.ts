import {createClient,SupabaseClient} from '@supabase/supabase-js';
export const supabaseUrl=process.env.NEXT_PUBLIC_SUPABASE_URL||'https://olsbfenohvyobmygkkuq.supabase.co';
export const supabaseAnonKey=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||'';
let client:SupabaseClient|null=null;
export function browserClient():SupabaseClient|null{
  if(!supabaseAnonKey) return null;
  if(!client) client=createClient(supabaseUrl,supabaseAnonKey);
  return client;
}
export function serviceClient():SupabaseClient|null{
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!key) return null;
  return createClient(supabaseUrl,key,{auth:{persistSession:false}});
}

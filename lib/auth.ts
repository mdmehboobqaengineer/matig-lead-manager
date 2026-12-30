import {serviceClient,supabaseUrl,supabaseAnonKey} from './supabase';
import {createClient} from '@supabase/supabase-js';
// Verify bearer JWT against Supabase Auth, then load profile with service role.
export async function requireProfile(req:Request){
  const auth=req.headers.get('authorization')||'';
  const token=auth.replace(/^Bearer\s+/i,'');
  if(!token||!supabaseAnonKey) return {error:'Not signed in',status:401 as const};
  const anon=createClient(supabaseUrl,supabaseAnonKey);
  const {data,error}=await anon.auth.getUser(token);
  if(error||!data.user) return {error:'Invalid session',status:401 as const};
  const svc=serviceClient();
  if(!svc) return {error:'Server database key not configured',status:503 as const};
  const {data:profile}=await svc.from('profiles').select('*').eq('id',data.user.id).single();
  if(!profile) return {error:'No team profile provisioned for this login',status:403 as const};
  return {user:data.user,profile,svc};
}

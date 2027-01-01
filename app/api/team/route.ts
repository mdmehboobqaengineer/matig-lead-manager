import {NextResponse} from 'next/server';
import {createClient} from '@supabase/supabase-js';
import {requireProfile} from '../../../lib/auth';
import {serviceClient,supabaseUrl,supabaseAnonKey} from '../../../lib/supabase';
export const dynamic='force-dynamic';

// Team & Permissions. Admin (or the owner) creates team profiles with a role
// and permissions; every created user then appears in the Assign reviewer
// dropdown. Creation prefers the service-role key when it is configured in
// Cloudflare (auth.admin.createUser, email pre-confirmed). Without it, the
// login is created through public sign-up and the profile row is inserted by
// the Admin under RLS (see supabase/migrations/20261230_team_permissions.sql:
// team can read profiles, Admin can insert/update them). The temporary
// password is set by Admin in the form and shared with the team member
// directly; it is never stored in the profile row or logged.
const ROLES=['super_admin','admin','semi_admin','manager','employee'];
const PERMISSION_KEYS=['approve','assign','send','manage_team','view_activity','assigned_only','email_access','internal_notes'];
const PROFILE_COLS='id,email,full_name,role,permissions,is_owner_secret,title,avatar_url,created_at';

function isAdmin(a:any){return ['admin','super_admin'].includes(a.profile.role)||a.profile.is_owner_secret}
function cleanPermissions(input:any,role:string){
  const out:Record<string,boolean>={};
  const src=input&&typeof input==='object'?input:null;
  for(const k of PERMISSION_KEYS){
    out[k]=src?!!src[k]:(role==='admin'||role==='semi_admin'||role==='manager'?['approve','assign','send'].includes(k):k==='approve');
  }
  if(role==='admin')out.manage_team=true;
  return out;
}
async function listTeam(db:any){
  let {data,error}=await db.from('profiles').select(PROFILE_COLS).order('created_at',{ascending:true});
  if(error){ // title/avatar columns missing until settings migration runs
    const retry=await db.from('profiles').select('id,email,full_name,role,permissions,is_owner_secret,created_at').order('created_at',{ascending:true});
    data=retry.data;error=retry.error;
  }
  if(error)throw new Error(error.message);
  return (data||[]).map((p:any)=>({...p,permissions:p.permissions||{}}));
}

export async function GET(req:Request){
  const a=await requireProfile(req); if('error' in a) return NextResponse.json({ok:false,error:a.error},{status:a.status});
  try{return NextResponse.json({ok:true,team:await listTeam(a.db),canManage:isAdmin(a)},{headers:{'cache-control':'no-store'}})}
  catch(e:any){return NextResponse.json({ok:false,error:e.message},{status:500})}
}

export async function POST(req:Request){
  const a=await requireProfile(req); if('error' in a) return NextResponse.json({ok:false,error:a.error},{status:a.status});
  if(!isAdmin(a)) return NextResponse.json({ok:false,error:'Only Admin can create team users'},{status:403});
  const body=await req.json().catch(()=>({}));
  const email=String(body.email||'').trim().toLowerCase();
  const fullName=String(body.full_name||'').trim();
  const password=String(body.password||'');
  const role=ROLES.includes(body.role)?body.role:'employee';
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ok:false,error:'Enter a valid email for the new user'},{status:400});
  if(!fullName) return NextResponse.json({ok:false,error:'Enter the team member name'},{status:400});
  if(password.length<8) return NextResponse.json({ok:false,error:'Temporary password must be at least 8 characters'},{status:400});
  const permissions=cleanPermissions(body.permissions,role);

  // Already a team profile? Then they are already assignable; do not duplicate.
  const {data:existing}=await a.db.from('profiles').select(PROFILE_COLS).eq('email',email).maybeSingle();
  if(existing) return NextResponse.json({ok:false,error:'This email already has a team profile — it is already in the assign list',team:await listTeam(a.db).catch(()=>[])},{status:409});

  const svc=serviceClient();
  let userId='';let needsConfirm=false;
  if(svc){
    const {data,error}=await svc.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{full_name:fullName}});
    if(error) return NextResponse.json({ok:false,error:error.message},{status:400});
    userId=data.user.id;
  }else{
    if(!supabaseAnonKey) return NextResponse.json({ok:false,error:'Login is not configured yet'},{status:503});
    const anon=createClient(supabaseUrl,supabaseAnonKey,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data,error}=await anon.auth.signUp({email,password,options:{data:{full_name:fullName}}});
    if(error) return NextResponse.json({ok:false,error:error.message},{status:400});
    // Existing auth user: Supabase returns an obfuscated user with no identities.
    if(!data.user||(data.user.identities&&data.user.identities.length===0))
      return NextResponse.json({ok:false,error:'A login with this email already exists. Use a different email, or ask Admin to reset that login password in Supabase.'},{status:409});
    userId=data.user.id;
    needsConfirm=!data.session; // email confirmation on: user confirms once, then signs in
  }

  const row={id:userId,email,full_name:fullName,role,permissions,is_owner_secret:false};
  const insertDb=svc||a.db;
  const {data:profile,error:perr}=await insertDb.from('profiles').insert(row).select(PROFILE_COLS).single();
  if(perr){
    const hint=/row-level security|permission denied/i.test(perr.message)
      ?'Login created, but the profile could not be saved yet: run supabase/migrations/20261230_team_permissions.sql once in the Supabase SQL Editor, then create the user again with the same email.'
      :perr.message;
    return NextResponse.json({ok:false,error:hint},{status:500});
  }
  await a.db.from('activity_logs').insert({profile_id:a.profile.id,action:'team_create',entity:'profile',entity_id:userId});
  return NextResponse.json({ok:true,profile:{...profile,permissions:profile.permissions||permissions},needsConfirm,team:await listTeam(a.db).catch(()=>[profile])});
}

export async function PATCH(req:Request){
  const a=await requireProfile(req); if('error' in a) return NextResponse.json({ok:false,error:a.error},{status:a.status});
  if(!isAdmin(a)) return NextResponse.json({ok:false,error:'Only Admin can change roles and permissions'},{status:403});
  const body=await req.json().catch(()=>({}));
  const id=String(body.id||'');
  if(!id) return NextResponse.json({ok:false,error:'Missing user id'},{status:400});
  const {data:target}=await a.db.from('profiles').select(PROFILE_COLS).eq('id',id).maybeSingle();
  if(!target) return NextResponse.json({ok:false,error:'Team user not found'},{status:404});
  const patch:any={};
  if(body.role!==undefined){
    if(!ROLES.includes(body.role)) return NextResponse.json({ok:false,error:'Unknown role'},{status:400});
    if(target.is_owner_secret&&body.role!=='admin') return NextResponse.json({ok:false,error:'Owner role cannot be changed'},{status:400});
    if(id===a.profile.id&&body.role!==a.profile.role) return NextResponse.json({ok:false,error:'You cannot change your own role'},{status:400});
    patch.role=body.role;
  }
  if(body.permissions!==undefined)patch.permissions=cleanPermissions(body.permissions,patch.role||target.role);
  if(body.full_name!==undefined){const n=String(body.full_name).trim();if(!n)return NextResponse.json({ok:false,error:'Name cannot be empty'},{status:400});patch.full_name=n}
  if(Object.keys(patch).length===0) return NextResponse.json({ok:false,error:'Nothing to save'},{status:400});
  const {data,error}=await a.db.from('profiles').update(patch).eq('id',id).select(PROFILE_COLS).single();
  if(error){
    const hint=/row-level security|permission denied/i.test(error.message)
      ?'Run supabase/migrations/20261230_team_permissions.sql once in the Supabase SQL Editor so Admin can update team profiles.'
      :error.message;
    return NextResponse.json({ok:false,error:hint},{status:500});
  }
  await a.db.from('activity_logs').insert({profile_id:a.profile.id,action:'team_update',entity:'profile',entity_id:id});
  return NextResponse.json({ok:true,profile:{...data,permissions:data.permissions||{}},team:await listTeam(a.db).catch(()=>[data])});
}

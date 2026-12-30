import {NextResponse} from 'next/server';
import {requireProfile} from '../../../lib/auth';
export const dynamic='force-dynamic';

// Settings > My Profile. Email and role are shown read-only (email is the
// login, role is assigned by Admin); name/phone/title/bio/avatar are saved
// to the caller's own profile row under RLS, so they persist after refresh.
// Preferred storage is the profile columns added by
// supabase/migrations/20261230_profile_settings.sql. If that migration has
// not been run yet, the same fields are stored in
// permissions.profile_settings instead of failing the save.
const FIELDS=['full_name','phone','title','bio','avatar_url'] as const;
const LIMITS:Record<string,number>={full_name:120,phone:40,title:120,bio:1000,avatar_url:900000};

function clean(body:any){
  const patch:any={};
  for(const f of FIELDS){
    if(body[f]===undefined) continue;
    const v=body[f]===null?'':String(body[f]).trim();
    if(v.length>LIMITS[f]) return {error:`${f} is too long`};
    patch[f]=v||null;
  }
  if(patch.full_name!==undefined&&!patch.full_name) return {error:'Name cannot be empty'};
  if(patch.avatar_url&&!/^(https:\/\/|data:image\/(png|jpeg|webp);base64,)/.test(patch.avatar_url))
    return {error:'Profile picture must be an uploaded image or https URL'};
  return {patch};
}

export async function GET(req:Request){
  const a=await requireProfile(req); if('error' in a) return NextResponse.json({ok:false,error:a.error},{status:a.status});
  return NextResponse.json({ok:true,profile:a.profile},{headers:{'cache-control':'no-store'}});
}

export async function PATCH(req:Request){
  const a=await requireProfile(req); if('error' in a) return NextResponse.json({ok:false,error:a.error},{status:a.status});
  const body=await req.json().catch(()=>({}));
  const {patch,error}=clean(body);
  if(error) return NextResponse.json({ok:false,error},{status:400});
  if(!patch||Object.keys(patch).length===0) return NextResponse.json({ok:false,error:'Nothing to save'},{status:400});

  // 1) Column storage (after migration). updated_at may also be new, so
  // retry without it before falling back.
  let saved:any=null;
  for(const attempt of [{...patch,updated_at:new Date().toISOString()},patch]){
    const {data,error:err}=await a.db.from('profiles').update(attempt).eq('id',a.profile.id).select('*').single();
    if(!err&&data){saved=data;break}
    // Missing column -> migration not run yet; use the JSON fallback.
    if(err&&!/column|schema cache/i.test(err.message)) return NextResponse.json({ok:false,error:err.message},{status:500});
  }
  if(!saved){
    // 2) Fallback: permissions.profile_settings (full_name is an old column).
    const {full_name,...extra}=patch;
    const permissions={...(a.profile.permissions||{}),profile_settings:{...((a.profile.permissions||{}).profile_settings||{}),...extra}};
    const upd:any={permissions}; if(full_name!==undefined) upd.full_name=full_name;
    const {data,error:err}=await a.db.from('profiles').update(upd).eq('id',a.profile.id).select('*').single();
    if(err) return NextResponse.json({ok:false,error:'Profile table is read-only until the settings migration runs',fallback:'auth_metadata'},{status:409});
    saved=data;
  }
  await a.db.from('activity_logs').insert({profile_id:a.profile.id,action:'profile_update',entity:'profile',entity_id:a.profile.id});
  const extra=(saved.permissions&&saved.permissions.profile_settings)||{};
  const profile={...saved,phone:saved.phone??extra.phone??null,title:saved.title??extra.title??null,bio:saved.bio??extra.bio??null,avatar_url:saved.avatar_url??extra.avatar_url??null};
  return NextResponse.json({ok:true,profile});
}

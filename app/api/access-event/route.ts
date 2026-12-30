import {NextResponse} from 'next/server';
import {createClient} from '@supabase/supabase-js';
import {requireProfile} from '../../../lib/auth';
import {supabaseUrl,supabaseAnonKey} from '../../../lib/supabase';

export const dynamic='force-dynamic';

const EVENTS=new Set(['app_open','login_attempt','login_failed','login_success','session_open','section_view','lead_view']);
const clean=(v:any,max=180)=>String(v||'').trim().slice(0,max);
function deviceInfo(ua:string){
  const device=/iPad|Tablet/i.test(ua)?'Tablet':/Mobi|Android|iPhone/i.test(ua)?'Mobile':'Desktop';
  const browser=/Edg\//.test(ua)?'Edge':/OPR\//.test(ua)?'Opera':/Chrome\//.test(ua)?'Chrome':/Firefox\//.test(ua)?'Firefox':/Safari\//.test(ua)?'Safari':'Browser';
  const os=/Windows/i.test(ua)?'Windows':/Android/i.test(ua)?'Android':/iPhone|iPad|iOS/i.test(ua)?'iOS':/Mac OS/i.test(ua)?'macOS':/Linux/i.test(ua)?'Linux':'Unknown OS';
  return {device,browser,os};
}

export async function POST(req:Request){
  const body=await req.json().catch(()=>({}));
  const event=clean(body.event,40);
  if(!EVENTS.has(event)) return NextResponse.json({ok:false,error:'Unknown event'},{status:400});
  if(!supabaseAnonKey) return NextResponse.json({ok:false,error:'Not configured'},{status:503});

  let profile:any=null;
  let db:any=createClient(supabaseUrl,supabaseAnonKey,{auth:{persistSession:false}});
  if(req.headers.get('authorization')){
    const a=await requireProfile(req);
    if(!('error' in a)){profile=a.profile;db=a.db;}
  }

  const ua=clean(req.headers.get('user-agent'),500);
  const ip=clean(req.headers.get('cf-connecting-ip')||req.headers.get('x-forwarded-for')?.split(',')[0],80);
  const metadata={
    email_attempted:clean(body.email,180).toLowerCase()||null,
    profile_name:profile?.full_name||null,
    profile_email:profile?.email||null,
    profile_role:profile?.role||null,
    section:clean(body.section,80)||null,
    lead_id:clean(body.leadId,80)||null,
    lead_company:clean(body.leadCompany,180)||null,
    path:clean(body.path,180)||'/',
    language:clean(body.language,40)||null,
    timezone:clean(body.timezone,80)||null,
    screen:clean(body.screen,40)||null,
    ip:ip||null,
    city:clean(req.headers.get('cf-ipcity')||req.headers.get('x-vercel-ip-city'),100)||null,
    region:clean(req.headers.get('cf-region')||req.headers.get('x-vercel-ip-country-region'),100)||null,
    country:clean(req.headers.get('cf-ipcountry')||req.headers.get('x-vercel-ip-country'),10)||null,
    ...deviceInfo(ua),
    user_agent:ua||null,
  };
  const row={profile_id:profile?.id||null,action:event,entity:metadata.lead_id?'lead':'app',entity_id:metadata.lead_id||metadata.section||'lead-manager',metadata};
  let {error}=await db.from('activity_logs').insert(row);
  if(error&&/metadata|column/i.test(error.message)){
    const fallback={profile_id:row.profile_id,action:event,entity:row.entity,entity_id:JSON.stringify(metadata).slice(0,900)};
    const retry=await db.from('activity_logs').insert(fallback);
    error=retry.error;
  }
  if(error) return NextResponse.json({ok:false,error:error.message},{status:500});

  return NextResponse.json({ok:true},{headers:{'cache-control':'no-store'}});
}

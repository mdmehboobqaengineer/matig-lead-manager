import {NextResponse} from 'next/server';
import {requireProfile} from '../../../lib/auth';
export async function GET(req:Request){
  const a=await requireProfile(req); if('error' in a) return NextResponse.json({ok:false,error:a.error},{status:a.status});
  const {data:leads,error}=await a.svc.from('leads').select('*').order('score',{ascending:false}).limit(1000);
  if(error) return NextResponse.json({ok:false,error:error.message},{status:500});
  const {data:drafts}=await a.svc.from('drafts').select('*');
  return NextResponse.json({ok:true,leads,drafts:drafts||[],profile:a.profile});
}
export async function POST(req:Request){
  const a=await requireProfile(req); if('error' in a) return NextResponse.json({ok:false,error:a.error},{status:a.status});
  const body=await req.json().catch(()=>({}));
  if(body.type==='heartbeat'){
    await a.svc.from('activity_logs').insert({profile_id:a.profile.id,action:'heartbeat',entity:'app',active_seconds:body.activeSeconds||30,idle_seconds:body.idleSeconds||0});
    return NextResponse.json({ok:true});
  }
  if(body.type==='create'){
    const {data,error}=await a.svc.from('leads').insert({company:body.company,website:body.website,country:body.country,service:body.service,pain_evidence:body.pain,contact:body.contact,source:'Manual',status:'new',added_by:'Muhammad Mehboob - Project Manager'}).select().single();
    if(error) return NextResponse.json({ok:false,error:error.message},{status:500});
    await a.svc.from('activity_logs').insert({profile_id:a.profile.id,action:'lead_create',entity:'lead',entity_id:data.id});
    return NextResponse.json({ok:true,lead:data});
  }
  if(body.type==='update'){
    const patch:any={updated_at:new Date().toISOString()};
    if(body.status)patch.status=body.status;
    if(body.reviewer!==undefined){patch.reviewer_name=body.reviewer;patch.status=body.status||'assigned'}
    const {error}=await a.svc.from('leads').update(patch).eq('id',body.id);
    if(error) return NextResponse.json({ok:false,error:error.message},{status:500});
    if(body.draft!==undefined||body.draftSubject!==undefined){
      await a.svc.from('drafts').upsert({lead_id:body.id,channel:'email',subject:body.draftSubject||null,body:body.draft||'',status:body.status==='approved'?'approved':'draft_ready',approved_by:body.status==='approved'?a.profile.id:null,approved_at:body.status==='approved'?new Date().toISOString():null},{onConflict:'lead_id,channel'});
    }
    await a.svc.from('activity_logs').insert({profile_id:a.profile.id,action:'lead_'+(body.status||'update'),entity:'lead',entity_id:body.id});
    return NextResponse.json({ok:true});
  }
  return NextResponse.json({ok:false,error:'Unknown action'},{status:400});
}

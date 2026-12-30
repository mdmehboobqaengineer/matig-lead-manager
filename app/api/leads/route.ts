import {NextResponse} from 'next/server';
import {requireProfile} from '../../../lib/auth';
export const dynamic='force-dynamic';
export async function GET(req:Request){
  const a=await requireProfile(req); if('error' in a) return NextResponse.json({ok:false,error:a.error},{status:a.status});
  const {data:leads,error}=await a.db.from('leads').select('*').order('score',{ascending:false}).limit(1000);
  if(error) return NextResponse.json({ok:false,error:error.message},{status:500});
  const {data:drafts}=await a.db.from('drafts').select('*');
  const {data:feedback}=await a.db.from('feedback').select('*').order('created_at',{ascending:false}).limit(50);
  // Team list for the Assign reviewer dropdown: every created user shows.
  let team:any[]=[];
  const tq=await a.db.from('profiles').select('id,email,full_name,role,title,avatar_url').order('created_at',{ascending:true});
  if(!tq.error)team=tq.data||[];
  else{const basic=await a.db.from('profiles').select('id,email,full_name,role').order('created_at',{ascending:true});team=basic.data||[]}
  return NextResponse.json({ok:true,leads,drafts:drafts||[],feedback:feedback||[],profile:a.profile,team},{headers:{'cache-control':'no-store'}});
}
export async function POST(req:Request){
  const a=await requireProfile(req); if('error' in a) return NextResponse.json({ok:false,error:a.error},{status:a.status});
  const body=await req.json().catch(()=>({}));
  if(body.type==='heartbeat'){
    await a.db.from('activity_logs').insert({profile_id:a.profile.id,action:'heartbeat',entity:'app',active_seconds:body.activeSeconds||30,idle_seconds:body.idleSeconds||0});
    return NextResponse.json({ok:true});
  }
  if(body.type==='feedback'){
    const text=String(body.body||'').trim();
    if(!text) return NextResponse.json({ok:false,error:'Write the feedback first'},{status:400});
    const {data,error}=await a.db.from('feedback').insert({profile_id:a.profile.id,kind:body.kind||'bug',body:text}).select().single();
    if(error) return NextResponse.json({ok:false,error:error.message},{status:500});
    return NextResponse.json({ok:true,feedback:data});
  }
  if(body.type==='create'){
    const {data,error}=await a.db.from('leads').insert({company:body.company,website:body.website,country:body.country,service:body.service,pain_evidence:body.pain,contact:body.contact,source:'Manual',status:'new',added_by:'Muhammad Mehboob - Project Manager'}).select().single();
    if(error) return NextResponse.json({ok:false,error:error.message},{status:500});
    await a.db.from('activity_logs').insert({profile_id:a.profile.id,action:'lead_create',entity:'lead',entity_id:data.id});
    return NextResponse.json({ok:true,lead:data});
  }
  if(body.type==='update'){
    const patch:any={updated_at:new Date().toISOString()};
    if(body.status)patch.status=body.status;
    if(body.reviewer!==undefined){patch.reviewer_name=body.reviewer||null;patch.assigned_reviewer=body.reviewerId||null;patch.status=body.reviewer?(body.status||'assigned'):(body.status||'draft_ready')}
    const {error}=await a.db.from('leads').update(patch).eq('id',body.id);
    if(error) return NextResponse.json({ok:false,error:error.message},{status:500});
    if(body.draft!==undefined||body.draftSubject!==undefined){
      // Merge with the saved draft so editing the subject never wipes the
      // body (and vice versa) — the old upsert erased the other field.
      const {data:existing}=await a.db.from('drafts').select('*').eq('lead_id',body.id).eq('channel','email').maybeSingle();
      const {error:derr}=await a.db.from('drafts').upsert({
        lead_id:body.id,channel:'email',
        subject:body.draftSubject!==undefined?body.draftSubject:(existing?.subject??null),
        body:body.draft!==undefined?body.draft:(existing?.body??''),
        status:body.status==='approved'?'approved':(existing?.status==='approved'?'approved':'draft_ready'),
        approved_by:body.status==='approved'?a.profile.id:(existing?.approved_by??null),
        approved_at:body.status==='approved'?new Date().toISOString():(existing?.approved_at??null)
      },{onConflict:'lead_id,channel'});
      if(derr) return NextResponse.json({ok:false,error:derr.message},{status:500});
    }
    await a.db.from('activity_logs').insert({profile_id:a.profile.id,action:'lead_'+(body.status||'update'),entity:'lead',entity_id:body.id});
    return NextResponse.json({ok:true});
  }
  return NextResponse.json({ok:false,error:'Unknown action'},{status:400});
}

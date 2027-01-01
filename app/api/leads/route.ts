import {NextResponse} from 'next/server';
import {requireProfile} from '../../../lib/auth';
export const dynamic='force-dynamic';
export async function GET(req:Request){
  const a=await requireProfile(req); if('error' in a) return NextResponse.json({ok:false,error:a.error},{status:a.status});
  const assignedOnly=!!(a.profile.permissions&&a.profile.permissions.assigned_only)&&a.profile.role!=='admin'&&!a.profile.is_owner_secret;
  let lq=a.db.from('leads').select('*').order('score',{ascending:false}).limit(1000);
  if(assignedOnly)lq=lq.eq('assigned_reviewer',a.profile.id);
  let {data:leads,error}=await lq; if(!['admin','super_admin'].includes(a.profile.role)&&!a.profile.is_owner_secret)leads=(leads||[]).filter((l:any)=>!l.deleted_at);
  if(error) return NextResponse.json({ok:false,error:error.message},{status:500});
  const leadIds=new Set((leads||[]).map((l:any)=>l.id));
  const {data:allDrafts}=await a.db.from('drafts').select('*');
  const drafts=assignedOnly?(allDrafts||[]).filter((d:any)=>leadIds.has(d.lead_id)):(allDrafts||[]);
  let featureRequests:any[]=[]; const frq=await a.db.from('feature_requests').select('*').order('created_at',{ascending:false}).limit(100); if(!frq.error)featureRequests=frq.data||[];
  let notes:any[]=[];
  const nq=await a.db.from('internal_notes').select('*').order('created_at',{ascending:false}).limit(200);
  if(!nq.error)notes=(nq.data||[]).filter((n:any)=>['admin','super_admin'].includes(a.profile.role)||a.profile.is_owner_secret||n.author_id===a.profile.id||n.assigner_id===a.profile.id);
  const {data:feedback}=await a.db.from('feedback').select('*').order('created_at',{ascending:false}).limit(50);
  // Team list for the Assign reviewer dropdown: every created user shows.
  let team:any[]=[];
  const tq=await a.db.from('profiles').select('id,email,full_name,role,title,avatar_url').order('created_at',{ascending:true});
  if(!tq.error)team=tq.data||[];
  else{const basic=await a.db.from('profiles').select('id,email,full_name,role').order('created_at',{ascending:true});team=basic.data||[]}
  return NextResponse.json({ok:true,leads,drafts:drafts||[],notes,featureRequests,feedback:feedback||[],profile:a.profile,team},{headers:{'cache-control':'no-store'}});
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
  if(body.type==='feature_request'){
    const title=String(body.title||'').trim();const details=String(body.details||'').trim();if(!title||!details)return NextResponse.json({ok:false,error:'Select feature and write message first'},{status:400});const {data:exist}=await a.db.from('feature_requests').select('*').eq('requester_id',a.profile.id).eq('title',title).eq('status','pending').maybeSingle();if(exist)return NextResponse.json({ok:true,featureRequest:exist,duplicate:true});const {data,error}=await a.db.from('feature_requests').insert({requester_id:a.profile.id,title,details,status:'pending'}).select().single();
    if(error)return NextResponse.json({ok:false,error:error.message},{status:500}); return NextResponse.json({ok:true,featureRequest:data});
  }
  if(body.type==='feature_decision'){
    if(!['admin','super_admin'].includes(a.profile.role)&&!a.profile.is_owner_secret)return NextResponse.json({ok:false,error:'Only Admin/SuperAdmin'},{status:403});
    const patch:any={updated_at:new Date().toISOString()};
    if(body.assignedAdminId!==undefined){patch.assigned_admin_id=body.assignedAdminId||null;patch.status='under_review'}
    if(body.decision){if(!String(body.reason||'').trim())return NextResponse.json({ok:false,error:'Reason required'},{status:400});patch.status=body.decision;patch.decision_reason=body.reason;patch.decided_by=a.profile.id}
    const {data,error}=await a.db.from('feature_requests').update(patch).eq('id',body.id).select().single();
    if(error)return NextResponse.json({ok:false,error:error.message},{status:500}); return NextResponse.json({ok:true,featureRequest:data});
  }
  if(body.type==='internal_note'){
    const text=String(body.body||'').trim(); if(!text||!body.leadId)return NextResponse.json({ok:false,error:'Write internal note first'},{status:400});
    const {data:lead}=await a.db.from('leads').select('id,assigned_reviewer').eq('id',body.leadId).maybeSingle();
    if(!lead)return NextResponse.json({ok:false,error:'Lead not found'},{status:404});
    const assignedOnly2=!!(a.profile.permissions&&a.profile.permissions.assigned_only)&&a.profile.role!=='admin'&&!a.profile.is_owner_secret;
    if(assignedOnly2&&lead.assigned_reviewer!==a.profile.id&&!(a.profile.permissions&&a.profile.permissions.email_access))return NextResponse.json({ok:false,error:'Only assigned leads'},{status:403});
    const {data,error}=await a.db.from('internal_notes').insert({lead_id:body.leadId,author_id:a.profile.id,assigner_id:lead.assigned_reviewer||a.profile.id,context:body.context||'lead',body:text,visibility:body.visibility||'assigner_admin',visible_to:body.visibleTo||null}).select().single();
    if(error)return NextResponse.json({ok:false,error:error.message},{status:500});
    return NextResponse.json({ok:true,note:data});
  }
  if(body.type==='urgent_research'){
    const patch:any={}; if(body.action==='request')patch.urgent_research_status='requested';
    if(body.action==='approve'){if(!['admin','super_admin'].includes(a.profile.role))return NextResponse.json({ok:false,error:'Admin/SuperAdmin only'},{status:403});patch.urgent_research_status='approved_researching'}
    const {data,error}=await a.db.from('leads').update(patch).eq('id',body.leadId).select().single(); if(error)return NextResponse.json({ok:false,error:error.message},{status:500}); return NextResponse.json({ok:true,lead:data});
  }
  if(body.type==='delete_request'){
    const {data,error}=await a.db.from('leads').update({delete_requested_by:a.profile.id,delete_admin_approved:false,delete_super_approved:false}).eq('id',body.leadId).select().single(); if(error)return NextResponse.json({ok:false,error:error.message},{status:500}); return NextResponse.json({ok:true,lead:data,message:'Delete request sent. Admin and SuperAdmin both must approve.'});
  }
  if(body.type==='delete_approve'){
    if(!['admin','super_admin'].includes(a.profile.role)&&!a.profile.is_owner_secret)return NextResponse.json({ok:false,error:'Admin/SuperAdmin only'},{status:403});
    const {data:lead}=await a.db.from('leads').select('*').eq('id',body.leadId).maybeSingle(); if(!lead)return NextResponse.json({ok:false,error:'Lead not found'},{status:404});
    const patch:any={}; if(a.profile.role==='admin'||a.profile.is_owner_secret)patch.delete_admin_approved=true; if(a.profile.role==='super_admin')patch.delete_super_approved=true;
    if((lead.delete_admin_approved||patch.delete_admin_approved)&&(lead.delete_super_approved||patch.delete_super_approved))patch.deleted_at=new Date().toISOString();
    const {data,error}=await a.db.from('leads').update(patch).eq('id',body.leadId).select().single(); if(error)return NextResponse.json({ok:false,error:error.message},{status:500}); return NextResponse.json({ok:true,lead:data});
  }
  if(body.type==='create'){
    let website=String(body.website||'').trim(); if(website&&!/^https?:\/\//i.test(website))website='https://'+website;
    if(website){try{const u=new URL(website);if(!u.hostname.includes('.'))throw new Error('bad');const r=await fetch(website,{method:'GET',redirect:'follow',signal:AbortSignal.timeout(8000)});if(r.status>=400)throw new Error('Website not reachable: '+r.status)}catch(e:any){return NextResponse.json({ok:false,error:'Website link check failed. Enter real existing website.'},{status:400})}}
    const researched=body.leadType==='researched';
    const {data,error}=await a.db.from('leads').insert({company:body.company,website,country:body.country||null,service:body.service||null,score:Number(body.score||0),pain_evidence:body.pain||null,contact:body.contact||null,decision_maker:body.decisionMaker||null,source:body.source||'Manual',status:researched?'researched':'new',added_by:'Muhammad Mehboob - Project Manager'}).select().single();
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

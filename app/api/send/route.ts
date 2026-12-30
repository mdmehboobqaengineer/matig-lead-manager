import {NextResponse} from 'next/server';
import {requireProfile} from '../../../lib/auth';
// Guarded send: approved lead only. Until DKIM fixed + Mehboob exact go, ONLY test to owner inbox.
export async function POST(req:Request){
  const a=await requireProfile(req); if('error' in a) return NextResponse.json({ok:false,error:a.error},{status:a.status});
  const body=await req.json().catch(()=>({}));
  const {data:lead}=await a.svc.from('leads').select('*').eq('id',body.leadId).single();
  if(!lead) return NextResponse.json({ok:false,error:'Lead not found'},{status:404});
  if(lead.status!=='approved') return NextResponse.json({ok:false,error:'Lead not approved. Approve with 5-second confirm first.'},{status:409});
  const testMode=process.env.OUTREACH_LIVE!=='true';
  const to=testMode?(process.env.ZOHO_TEST_TO||'mehboob@matigtechnologix.online'):lead.contact;
  if(!process.env.ZOHO_ACCESS_TOKEN||!process.env.ZOHO_ACCOUNT_ID)
    return NextResponse.json({ok:false,error:'Zoho not connected yet. Connect Zoho OAuth in Integrations (secure env), then test send goes only to Mehboob inbox until DKIM + exact approval.',testMode,to},{status:501});
  const {data:draft}=await a.svc.from('drafts').select('*').eq('lead_id',lead.id).eq('channel','email').single();
  const res=await fetch(`https://mail.zoho.com/api/accounts/${process.env.ZOHO_ACCOUNT_ID}/messages`,{
    method:'POST',headers:{Authorization:`Zoho-oauthtoken ${process.env.ZOHO_ACCESS_TOKEN}`,'content-type':'application/json'},
    body:JSON.stringify({fromAddress:body.sender||'mehboob@matigtechnologix.online',toAddress:to,subject:(testMode?'[TEST] ':'')+(draft?.subject||'MATIG'),content:draft?.body||''})});
  if(!res.ok) return NextResponse.json({ok:false,error:'Zoho send failed: '+res.status},{status:502});
  await a.svc.from('messages').insert({lead_id:lead.id,draft_id:draft?.id,channel:'email',direction:'out',subject:draft?.subject,body:draft?.body,sent_at:new Date().toISOString()});
  if(!testMode) await a.svc.from('leads').update({status:'sent'}).eq('id',lead.id);
  await a.svc.from('activity_logs').insert({profile_id:a.profile.id,action:testMode?'zoho_test_send':'email_send',entity:'lead',entity_id:lead.id});
  return NextResponse.json({ok:true,testMode,to});
}

import {NextResponse} from 'next/server';
import {requireProfile} from '../../../lib/auth';
// Meetings: list/book/track. Calendar providers connect via official OAuth in Integrations;
// booking link (Meet/Zoom/Teams) stored per meeting. Deadline reminders via followups kind=meeting_deadline.
export async function GET(req:Request){
  const a=await requireProfile(req); if('error' in a) return NextResponse.json({ok:false,error:a.error},{status:a.status});
  const {data}=await a.svc.from('meetings').select('*,leads(company,contact)').order('starts_at',{ascending:true}).limit(200);
  return NextResponse.json({ok:true,meetings:data||[],providers:[
    {provider:'google_calendar',label:'Google Calendar + Meet',connected:!!process.env.GOOGLE_CALENDAR_ACCESS_TOKEN},
    {provider:'zoom',label:'Zoom',connected:!!process.env.ZOOM_ACCESS_TOKEN},
    {provider:'teams',label:'Microsoft Teams',connected:!!process.env.TEAMS_ACCESS_TOKEN}]});
}
export async function POST(req:Request){
  const a=await requireProfile(req); if('error' in a) return NextResponse.json({ok:false,error:a.error},{status:a.status});
  const b=await req.json().catch(()=>({}));
  if(b.type==='book'){
    const {data,error}=await a.svc.from('meetings').insert({lead_id:b.leadId||null,title:b.title||'Client meeting',starts_at:b.startsAt,deadline_at:b.deadlineAt||b.startsAt,notes:[b.provider,b.link,b.notes].filter(Boolean).join(' | '),status:'booked'}).select().single();
    if(error) return NextResponse.json({ok:false,error:error.message},{status:500});
    if(b.leadId){await a.svc.from('leads').update({status:'meeting'}).eq('id',b.leadId);
      await a.svc.from('followups').insert({lead_id:b.leadId,due_at:b.deadlineAt||b.startsAt,kind:'meeting_deadline',status:'pending'});}
    await a.svc.from('activity_logs').insert({profile_id:a.profile.id,action:'meeting_book',entity:'meeting',entity_id:data.id});
    return NextResponse.json({ok:true,meeting:data});
  }
  if(b.type==='status'){
    const {error}=await a.svc.from('meetings').update({status:b.status}).eq('id',b.id);
    if(error) return NextResponse.json({ok:false,error:error.message},{status:500});
    return NextResponse.json({ok:true});
  }
  return NextResponse.json({ok:false,error:'Unknown action'},{status:400});
}

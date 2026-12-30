'use client';
import {useEffect,useMemo,useState} from 'react';
import {Lead,Profile,OWNER_CREDIT} from '../lib/types';
import {browserClient} from '../lib/supabase';
const sections=['Dashboard','Leads','Add Lead','Approval Queue','Sent / Replies','Follow-ups','Meetings','Team & Permissions','Integrations','Feedback / Bugs'];
function mapLead(r:any,drafts:any[]):Lead{const d=drafts.find((x:any)=>x.lead_id===r.id);return{id:r.id,company:r.company,website:r.website||'',country:r.country||'',service:r.service||'',score:r.score||0,status:r.status,pain:r.pain_evidence||'',contact:r.contact||'',source:r.source||'',addedBy:r.added_by||OWNER_CREDIT,reviewer:r.reviewer_name||'',draft:d?.body||'',draftSubject:d?.subject||''}}
export default function Home(){
 const sb=browserClient();
 const [token,setToken]=useState('');const [profile,setProfile]=useState<Profile|null>(null);
 const [section,setSection]=useState('Dashboard');const [leads,setLeads]=useState<Lead[]>([]);const [selected,setSelected]=useState<Lead|null>(null);
 const [sender,setSender]=useState('mehboob@matigtechnologix.online');const [count,setCount]=useState(0);
 const [error,setError]=useState('');const [notice,setNotice]=useState('');const [query,setQuery]=useState('');const [activity,setActivity]=useState<any[]>([]);
 async function api(path:string,opts:any={}){const r=await fetch(path,{...opts,headers:{'content-type':'application/json',authorization:`Bearer ${token}`,...(opts.headers||{})}});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||('Request failed '+r.status));return j}
 async function load(tok:string){const r=await fetch('/api/leads',{headers:{authorization:`Bearer ${tok}`}});const j=await r.json();if(!r.ok)throw new Error(j.error||'Load failed');const ls=(j.leads||[]).map((x:any)=>mapLead(x,j.drafts||[]));setLeads(ls);setSelected(ls[0]||null);setProfile(j.profile)}
 useEffect(()=>{if(!sb)return;sb.auth.getSession().then(async({data})=>{const t=data.session?.access_token||'';if(t){setToken(t);try{await load(t)}catch(e:any){setError(e.message)}}})},[]);
 useEffect(()=>{if(!token)return;let active=0,idle=0,last=Date.now();const mark=()=>{last=Date.now()};window.addEventListener('mousemove',mark);window.addEventListener('keydown',mark);
  const t=setInterval(()=>{if(Date.now()-last<60000)active+=30;else idle+=30;api('/api/leads',{method:'POST',body:JSON.stringify({type:'heartbeat',activeSeconds:active,idleSeconds:idle})}).catch(()=>{});active=0;idle=0},30000);
  return()=>{clearInterval(t);window.removeEventListener('mousemove',mark);window.removeEventListener('keydown',mark)}},[token]);
 useEffect(()=>{if(count<=0||!selected)return;const t=setTimeout(async()=>{if(count===1){await persist(selected.id,{status:'approved'});setNotice('Approved. Send unlocked (test to Mehboob inbox until DKIM + exact go).')}setCount(count-1)},1000);return()=>clearTimeout(t)},[count]);
 const stats=useMemo(()=>({total:leads.length,today:leads.filter(l=>l.status==='draft_ready').length,waiting:leads.filter(l=>['draft_ready','assigned'].includes(l.status)).length,replies:leads.filter(l=>l.status==='replied').length}),[leads]);
 const filtered=leads.filter(l=>(l.company+' '+l.service+' '+l.country+' '+l.status).toLowerCase().includes(query.toLowerCase()));
 async function persist(id:string,p:Partial<Lead>){setLeads(ls=>ls.map(l=>l.id===id?{...l,...p}:l));setSelected(s=>s&&s.id===id?{...s,...p}:s);
   try{await api('/api/leads',{method:'POST',body:JSON.stringify({type:'update',id,...p})})}catch(e:any){setError(e.message)}}
 async function login(e:any){e.preventDefault();setError('');if(!sb){setError('Supabase login not configured yet: add NEXT_PUBLIC_SUPABASE_ANON_KEY in Cloudflare env.');return}
   const f=new FormData(e.target);const{data,error}=await sb.auth.signInWithPassword({email:String(f.get('email')),password:String(f.get('password'))});
   if(error){setError(error.message);return}const t=data.session?.access_token||'';setToken(t);try{await load(t)}catch(err:any){setError(err.message)}}
 async function addLead(e:any){e.preventDefault();const f=new FormData(e.target);
   try{const j=await api('/api/leads',{method:'POST',body:JSON.stringify({type:'create',company:f.get('company'),website:f.get('website'),country:f.get('country'),service:f.get('service'),pain:f.get('pain'),contact:f.get('contact')})});
   const lead=mapLead(j.lead,[]);setLeads([lead,...leads]);setSelected(lead);setSection('Leads');setNotice('Lead saved to database.')}catch(err:any){setError(err.message)}}
 if(!token||!profile)return <main className="main"><form className="panel login" onSubmit={login}><img className="logoImg" src="/logo.svg" alt="MATIG LeadManager"/><p className="muted">{OWNER_CREDIT}</p><h1>Team Login</h1>
   <label>Email</label><input name="email" type="email" required autoComplete="email"/><label>Password</label><input name="password" type="password" required autoComplete="current-password"/>
   {error&&<p className="error">{error}</p>}<button className="btn" type="submit">Sign In</button>
   <p className="muted">Private tool. Owner login first; team profiles are created by Admin. No public access.</p></form></main>;
 return <div className="app"><aside className="side"><img className="logoImg" src="/logo.svg" alt="MATIG LeadManager"/><div className="credit">{OWNER_CREDIT}<br/>{profile.email} • {profile.role}</div>
  <nav className="nav">{sections.map(s=><button key={s} className={section===s?'on':''} onClick={()=>setSection(s)}>{s}</button>)}</nav>
  <button className="btn ghost" onClick={async()=>{await sb?.auth.signOut();location.reload()}}>Sign Out</button></aside>
 <main className="main"><div className="top"><div><h1>{section}</h1><p className="muted">Goal: at least 1 paying ongoing client, $500+/month target.</p></div>
{(section==='Leads'||section==='Add Lead')&&<button className="btn" onClick={()=>setSection('Add Lead')}>+ Add Lead</button>}</div>
  {error&&<p className="error">{error}</p>}{notice&&<p className="pill">{notice}</p>}
  {(section==='Dashboard'||section==='Leads'||section==='Approval Queue')&&<>
   {section==='Dashboard'&&<div className="cards"><div className="card"><div className="num">{stats.total}</div><div className="muted">Total leads in database</div></div>
   <div className="card"><div className="num">{stats.waiting}</div><div className="muted">Drafts waiting</div></div>
   <div className="card"><div className="num">{stats.replies}</div><div className="muted">Replies</div></div>
   <div className="card"><div className="num">20+</div><div className="muted">White-label daily target</div></div></div>}
   <p><input placeholder="Search company, service, country, status" value={query} onChange={e=>setQuery(e.target.value)}/></p>
   <LeadPanel leads={(section==='Approval Queue'?filtered.filter(l=>['draft_ready','assigned','approved'].includes(l.status)):filtered).slice(0,100)}
    selected={selected} setSelected={setSelected} update={persist} sender={sender} setSender={setSender} count={count} setCount={setCount} api={api} setNotice={setNotice} setError={setError}/></>}
  {section==='Add Lead'&&<form className="panel" onSubmit={addLead}><label>Company</label><input name="company" required/><label>Website</label><input name="website" required/><label>Country</label><input name="country"/>
   <label>Service</label><select name="service"><option>Customer Support</option><option>QA</option><option>Web Development</option><option>Social Media</option><option>Lead Generation</option><option>Graphic Design</option><option>Digital Marketing</option><option>White-label</option></select>
   <label>Pain evidence</label><textarea name="pain"/><label>Contact</label><input name="contact"/><button className="btn">Save Lead</button></form>}
  {section==='Sent / Replies'&&<div className="panel"><h2>Replies inbox</h2><p className="muted">Zoho/Google replies sync here after OAuth connect. Declined leads stop follow-ups.</p>{leads.filter(l=>['sent','replied','declined'].includes(l.status)).map(l=><p key={l.id}><b>{l.company}</b> <span className="pill">{l.status}</span></p>)}</div>}
  {section==='Follow-ups'&&<div className="panel"><h2>Follow-ups</h2><p>Day 3 and Day 7 drafts prepared automatically. Approval required before every send.</p></div>}
  {section==='Meetings'&&<Meetings leads={leads} api={api} setNotice={setNotice} setError={setError}/>}
  {section==='Team & Permissions'&&<div className="panel"><h2>Team</h2>{['Admin — full access','Semi-Admin — review all, cannot edit design/settings','Manager — assign, approve, send','Employee — assigned leads only'].map(r=><p key={r}><span className="pill">{r}</span></p>)}
   <label>Create profile email</label><input placeholder="team@matigtechnologix.online"/><label>Role</label><select><option>Employee</option><option>Manager</option><option>Semi-Admin</option><option>Admin</option></select>
   <button className="btn" onClick={()=>setNotice('Admin creates Auth user in Supabase, then profile row with role. Invite email flow next.')}>Create &amp; Invite</button>
   {profile.is_owner_secret&&<><hr/><h3>Owner Activity</h3><button className="btn ghost" onClick={async()=>{try{const j=await api('/api/activity');setActivity(j.activity)}catch(e:any){setError(e.message)}}}>Load Activity Report</button>
   {activity.slice(0,50).map((a:any)=><p key={a.id} className="muted">{new Date(a.created_at).toLocaleString()} • {a.profiles?.email||a.profile_id} • {a.action} • active {a.active_seconds}s idle {a.idle_seconds}s</p>)}</>}</div>}
  {section==='Integrations'&&<Integrations/>}
  {section==='Feedback / Bugs'&&<div className="panel"><h2>Feedback / Bug Report</h2><textarea placeholder="Describe bug or suggestion"/><button className="btn">Submit</button><p className="muted">Reply signed {OWNER_CREDIT}. Fix work starts after report.</p></div>}
 </main></div>
}
function Integrations(){const[items,setItems]=useState<any[]>([]);useEffect(()=>{fetch('/api/integrations').then(r=>r.json()).then(j=>setItems(j.integrations||[]))},[]);
 return <div className="cards">{items.map(x=><div className="card" key={x.provider}><b>{x.label}</b><p className="muted">{x.method}</p><span className="pill">{x.connected?'Connected':'Not connected'}</span></div>)}</div>}
function LeadPanel({leads,selected,setSelected,update,sender,setSender,count,setCount,api,setNotice,setError}:any){
 if(!selected)return <div className="panel">No leads yet. Import runs after Supabase setup; manual Add Lead saves to database.</div>;
 return <div className="grid"><div className="panel"><h2>Leads ({leads.length} shown)</h2>{leads.map((l:Lead)=><div className="lead" key={l.id} onClick={()=>setSelected(l)}><b>{l.company}</b> <span className="pill">Score {l.score}</span><span className="pill">{l.status}</span>
  <div className="muted">{l.service} • {l.country} • {l.source}</div><div className="muted">Added by {l.addedBy}</div></div>)}</div>
 <div className="panel"><h2>{selected.company}</h2><p className="muted">{selected.website} • {selected.contact}</p><p><b>Pain:</b> {selected.pain}</p>
  <label>Assign reviewer</label><select value={selected.reviewer||''} onChange={e=>update(selected.id,{reviewer:e.target.value,status:'assigned'})}><option value="">Select team member</option><option>Saqib</option><option>Komal</option><option>Mehboob</option></select>
  <label>Draft subject</label><input value={selected.draftSubject||''} onChange={e=>update(selected.id,{draftSubject:e.target.value})}/>
  <label>Draft</label><textarea rows={8} value={selected.draft||''} onChange={e=>update(selected.id,{draft:e.target.value})}/>
  <label>Sender account</label><select value={sender} onChange={e=>setSender(e.target.value)}><option>mehboob@matigtechnologix.online</option><option>Saqib Zoho account</option><option>Komal Zoho account</option><option>Future Google account</option></select>
  <div className="row"><button className="btn ghost" onClick={()=>setCount(0)}>Edit / Cancel</button>
  {selected.status!=='approved'?<button className="btn" onClick={()=>setCount(5)}>{count?`Confirm approve in ${count}s — tap Edit to cancel`:'Approve'}</button>
  :<button className="btn" onClick={async()=>{try{const j=await api('/api/send',{method:'POST',body:JSON.stringify({leadId:selected.id,sender})});setNotice(j.testMode?`Test sent only to ${j.to}`:'Sent')}catch(e:any){setError(e.message)}}}>Send via Zoho</button>}</div>
  <p className="muted">Send unlocks only after approval. Until DKIM + exact go, send is test-only to Mehboob inbox. Reply/follow-up show on this lead.</p></div></div>
}

function Meetings({leads,api,setNotice,setError}:any){
 const[items,setItems]=useState<any[]>([]);const[providers,setProviders]=useState<any[]>([]);
 async function load(){try{const j=await api('/api/meetings');setItems(j.meetings);setProviders(j.providers)}catch(e:any){setError(e.message)}}
 useEffect(()=>{load()},[]);
 async function book(e:any){e.preventDefault();const f=new FormData(e.target);
  try{await api('/api/meetings',{method:'POST',body:JSON.stringify({type:'book',leadId:f.get('leadId'),title:f.get('title'),provider:f.get('provider'),link:f.get('link'),startsAt:new Date(String(f.get('startsAt'))).toISOString(),deadlineAt:f.get('deadlineAt')?new Date(String(f.get('deadlineAt'))).toISOString():null,notes:f.get('notes')})});
  setNotice('Meeting booked and tracked. Deadline reminder set.');load()}catch(err:any){setError(err.message)}}
 return <div className="grid"><form className="panel" onSubmit={book}><h2>Book Client Meeting</h2>
  <label>Client / Lead</label><select name="leadId"><option value="">Select lead</option>{leads.slice(0,200).map((l:Lead)=><option key={l.id} value={l.id}>{l.company}</option>)}</select>
  <label>Title</label><input name="title" placeholder="Discovery / trial discussion"/>
  <label>Meeting tool</label><select name="provider"><option>Google Meet</option><option>Zoom</option><option>Microsoft Teams</option><option>Phone</option></select>
  <label>Meeting link</label><input name="link" placeholder="Paste Meet / Zoom / Teams link"/>
  <label>Starts</label><input name="startsAt" type="datetime-local" required/>
  <label>Deadline / reminder</label><input name="deadlineAt" type="datetime-local"/>
  <label>Notes</label><textarea name="notes"/><button className="btn">Book Meeting</button>
  <h3>Calendar Integrations</h3>{providers.map((p:any)=><p key={p.provider}><span className="pill">{p.label}: {p.connected?'Connected':'Connect in Integrations (official OAuth)'}</span></p>)}
 </form><div className="panel"><h2>Upcoming &amp; Tracking</h2>
  {items.length===0&&<p className="muted">No meetings booked yet.</p>}
  {items.map((m:any)=><div className="lead" key={m.id}><b>{m.title}</b> <span className="pill">{m.status}</span>
   <div className="muted">{m.leads?.company||''} • {m.starts_at?new Date(m.starts_at).toLocaleString():''}</div>
   <div className="muted">Deadline: {m.deadline_at?new Date(m.deadline_at).toLocaleString():'-'} • {m.notes||''}</div>
   <div className="row">{['done','cancelled','rescheduled'].map(s=><button key={s} className="btn ghost" onClick={async()=>{await api('/api/meetings',{method:'POST',body:JSON.stringify({type:'status',id:m.id,status:s})});load()}}>{s}</button>)}</div></div>)}
 </div></div>
}

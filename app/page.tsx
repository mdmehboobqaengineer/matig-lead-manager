'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Lead,Profile,OWNER_CREDIT} from '../lib/types';
import {browserClient} from '../lib/supabase';
const sections=['Dashboard','Leads','Add Lead','Approval Queue','Sent / Replies','Follow-ups','Meetings','Team & Permissions','Integrations','Feedback / Bugs','Feature Requests','Deleted Leads','Settings'];
const icons:Record<string,string>={'Dashboard':'◈','Leads':'◎','Add Lead':'+','Approval Queue':'✓','Sent / Replies':'✉','Follow-ups':'↻','Meetings':'◷','Team & Permissions':'⚿','Integrations':'⬡','Feedback / Bugs':'⚑','Settings':'⚙'};
function mapLead(r:any,drafts:any[]):Lead{const d=drafts.find((x:any)=>x.lead_id===r.id);return{id:r.id,company:r.company,website:r.website||'',country:r.country||'',service:r.service||'',score:r.score||0,status:r.status,pain:r.pain_evidence||'',contact:r.contact||'',source:r.source||'',addedBy:r.added_by||OWNER_CREDIT,reviewer:r.reviewer_name||'',draft:d?.body||'',draftSubject:d?.subject||'',createdAt:r.created_at,urgent:r.urgent_research_status||'none',deletedAt:r.deleted_at,deleteRequestedBy:r.delete_requested_by,decisionMaker:r.decision_maker||''}}
const UI_KEY='matig-leadmanager-ui';
export default function Home(){
 const [sb,setSb]=useState<any>(null);const [booting,setBooting]=useState(true);const [configured,setConfigured]=useState(true);
 const [token,setToken]=useState('');const tokenRef=useRef('');const [profile,setProfile]=useState<Profile|null>(null);
 const [section,setSection]=useState('Dashboard');const[leadType,setLeadType]=useState('new');const [leads,setLeads]=useState<Lead[]>([]);const [selected,setSelected]=useState<Lead|null>(null);
 const [sender,setSender]=useState('mehboob@matigtechnologix.online');const [count,setCount]=useState(0);const [countAll,setCountAll]=useState(0);
 const [error,setError]=useState('');const [team,setTeam]=useState<any[]>([]);const [query,setQuery]=useState('');const [activity,setActivity]=useState<any[]>([]);
 const [feedback,setFeedback]=useState<any[]>([]);const [notes,setNotes]=useState<any[]>([]);const [featureRequests,setFeatureRequests]=useState<any[]>([]);const [saveState,setSaveState]=useState('');const [busy,setBusy]=useState(false);const [showPw,setShowPw]=useState(false);
 const [preview,setPreview]=useState(false);const [navOpen,setNavOpen]=useState(true);const [fStatus,setFStatus]=useState('all');const [fService,setFService]=useState('all');const [fScore,setFScore]=useState(0);const [sortBy,setSortBy]=useState('score');const [page,setPage]=useState(1);
 const saveTimer=useRef<any>(null);const pendingSave=useRef<any>(null);const savedTimer=useRef<any>(null);const lastSectionRef=useRef('');const lastLeadRef=useRef('');
 function accessEvent(event:string,extra:any={},tok=''){try{fetch('/api/access-event',{method:'POST',keepalive:true,headers:{'content-type':'application/json',...((tok||tokenRef.current)?{authorization:`Bearer ${tok||tokenRef.current}`}:{})},body:JSON.stringify({event,path:location.pathname,language:navigator.language,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,screen:`${screen.width}x${screen.height}`,...extra})}).catch(()=>{})}catch{}}
 // Subtle saved indicator only (small text, auto-clears) — no toast banners.
 function markSaved(label='Saved ✓'){setSaveState(label);if(savedTimer.current)clearTimeout(savedTimer.current);savedTimer.current=setTimeout(()=>setSaveState(''),2500)}
 // Restore UI position (section / search / selected lead) after refresh.
 useEffect(()=>{try{const u=JSON.parse(localStorage.getItem(UI_KEY)||'{}');
   if(u.section&&sections.includes(u.section))setSection(u.section);
   if(u.query)setQuery(u.query); if(u.sender)setSender(u.sender);
   if(u.fStatus)setFStatus(u.fStatus); if(u.fService)setFService(u.fService); if(u.fScore)setFScore(u.fScore); if(u.sortBy)setSortBy(u.sortBy);
   if(typeof u.navOpen==='boolean')setNavOpen(u.navOpen);
 }catch{}},[]);
 useEffect(()=>{try{const u=JSON.parse(localStorage.getItem(UI_KEY)||'{}');
   localStorage.setItem(UI_KEY,JSON.stringify({...u,section,query,sender,fStatus,fService,fScore,sortBy,navOpen,selectedId:selected?.id||u.selectedId||''}))}catch{}},[section,query,sender,selected,fStatus,fService,fScore,sortBy,navOpen]);
 useEffect(()=>{setPage(1)},[query,fStatus,fService,fScore,sortBy,section]);
 async function api(path:string,opts:any={}){const r=await fetch(path,{...opts,headers:{'content-type':'application/json',authorization:`Bearer ${tokenRef.current}`,...(opts.headers||{})}});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||('Request failed '+r.status));return j}
 async function load(tok:string){const r=await fetch('/api/leads',{headers:{authorization:`Bearer ${tok}`},cache:'no-store'});const j=await r.json();if(!r.ok)throw new Error(j.error||'Load failed');
   const ls=(j.leads||[]).map((x:any)=>mapLead(x,j.drafts||[]));setLeads(ls);setFeedback(j.feedback||[]);setNotes(j.notes||[]);setFeatureRequests(j.featureRequests||[]);setProfile(j.profile);setTeam(j.team||[]);
   let want='';try{want=JSON.parse(localStorage.getItem(UI_KEY)||'{}').selectedId||''}catch{}
   setSelected((prev:any)=>ls.find((l:Lead)=>l.id===(prev?.id||want))||ls[0]||null)}
 // Boot: get public Supabase config at runtime (Cloudflare env), then restore
 // the saved session so a refresh keeps you signed in with data reloaded
 // from the database — nothing lives only in page memory.
 useEffect(()=>{(async()=>{
   try{
     const r=await fetch('/api/config',{cache:'no-store'});const c=await r.json().catch(()=>({}));
     const client=browserClient(c.supabaseUrl,c.supabaseAnonKey);
     if(!client){setConfigured(false);setBooting(false);return}
     setSb(client);
     const {data}=await client.auth.getSession();
     const t=data.session?.access_token||'';
     if(t){tokenRef.current=t;setToken(t);try{await load(t);if(!sessionStorage.getItem('matig-session-open')){sessionStorage.setItem('matig-session-open','1');accessEvent('session_open',{},t)}}catch(e:any){setError(e.message)}}else if(!sessionStorage.getItem('matig-app-open')){sessionStorage.setItem('matig-app-open','1');accessEvent('app_open')}
     client.auth.onAuthStateChange(async(_e:any,session:any)=>{
       const nt=session?.access_token||'';
       if(nt&&nt!==tokenRef.current){tokenRef.current=nt;setToken(nt);try{await load(nt)}catch{}}
       if(!nt){tokenRef.current='';setToken('');setProfile(null)}
     });
   }catch(e:any){setError(e.message)}
   setBooting(false);
 })()},[]);
 useEffect(()=>{if(!token||!profile||lastSectionRef.current===section)return;lastSectionRef.current=section;accessEvent('section_view',{section})},[token,profile,section]);
 useEffect(()=>{if(!token||!profile||!preview||!selected||lastLeadRef.current===selected.id)return;lastLeadRef.current=selected.id;accessEvent('lead_view',{section,leadId:selected.id,leadCompany:selected.company})},[token,profile,preview,selected,section]);
 useEffect(()=>{if(!token)return;let active=0,idle=0,last=Date.now();const mark=()=>{last=Date.now()};window.addEventListener('mousemove',mark);window.addEventListener('keydown',mark);
  const t=setInterval(()=>{if(Date.now()-last<60000)active+=30;else idle+=30;api('/api/leads',{method:'POST',body:JSON.stringify({type:'heartbeat',activeSeconds:active,idleSeconds:idle})}).catch(()=>{});active=0;idle=0},30000);
  return()=>{clearInterval(t);window.removeEventListener('mousemove',mark);window.removeEventListener('keydown',mark)}},[token]);
 useEffect(()=>{if(count<=0||!selected)return;const t=setTimeout(async()=>{if(count===1){await persist(selected.id,{status:'approved',draft:selected.draft,draftSubject:selected.draftSubject});markSaved('Approved ✓')}setCount(count-1)},1000);return()=>clearTimeout(t)},[count]);
 useEffect(()=>{if(countAll<=0)return;const t=setTimeout(async()=>{if(countAll===1){
   const waiting=leads.filter(l=>['draft_ready','assigned'].includes(l.status));
   for(const l of waiting){await persist(l.id,{status:'approved',draft:l.draft,draftSubject:l.draftSubject})}
   markSaved(`Approved ${waiting.length} ✓`)}setCountAll(countAll-1)},1000);return()=>clearTimeout(t)},[countAll]);
 const stats=useMemo(()=>({total:leads.length,waiting:leads.filter(l=>['draft_ready','assigned'].includes(l.status)).length,approved:leads.filter(l=>l.status==='approved').length,replies:leads.filter(l=>l.status==='replied').length}),[leads]);
 const services=useMemo(()=>Array.from(new Set(leads.map(l=>l.service).filter(Boolean))).sort(),[leads]);
 const filtered=useMemo(()=>{const q=query.trim().toLowerCase();
  const out=leads.filter(l=>(!q||(l.company+' '+l.service+' '+l.country+' '+l.status+' '+l.contact+' '+l.website+' '+l.reviewer+' '+l.pain).toLowerCase().includes(q))
   &&(fStatus==='all'||l.status===fStatus)&&(fService==='all'||l.service===fService)&&(l.score||0)>=fScore);
  return out.sort((a,b)=>sortBy==='company'?a.company.localeCompare(b.company):sortBy==='status'?a.status.localeCompare(b.status)||b.score-a.score:b.score-a.score)},[leads,query,fStatus,fService,fScore,sortBy]);
 async function persist(id:string,p:Partial<Lead>){setLeads(ls=>ls.map(l=>l.id===id?{...l,...p}:l));setSelected(s=>s&&s.id===id?{...s,...p}:s);
   setSaveState('Saving…');
   try{await api('/api/leads',{method:'POST',body:JSON.stringify({type:'update',id,...p})});markSaved()}
   catch(e:any){setSaveState('Save failed');setError(e.message);try{await load(tokenRef.current)}catch{}}}
 // Draft typing updates screen instantly, saves to Supabase after a short
 // pause with BOTH subject and body, so refresh never loses the draft.
 function editDraft(id:string,p:Partial<Lead>){
   setLeads(ls=>ls.map(l=>l.id===id?{...l,...p}:l));setSelected(s=>s&&s.id===id?{...s,...p}:s);
   const cur=selected&&selected.id===id?selected:leads.find(l=>l.id===id);
   pendingSave.current={id,draft:p.draft!==undefined?p.draft:cur?.draft||'',draftSubject:p.draftSubject!==undefined?p.draftSubject:cur?.draftSubject||''};
   setSaveState('Unsaved changes…');
   if(saveTimer.current)clearTimeout(saveTimer.current);
   saveTimer.current=setTimeout(async()=>{const s=pendingSave.current;if(!s)return;setSaveState('Saving…');
     try{await api('/api/leads',{method:'POST',body:JSON.stringify({type:'update',...s})});markSaved()}
     catch(e:any){setSaveState('Save failed — check connection');setError(e.message)}},800);
 }
 async function login(e:any){e.preventDefault();setError('');setBusy(true);
   if(!sb){setError('Login is not configured yet. Add NEXT_PUBLIC_SUPABASE_ANON_KEY in Cloudflare env, then refresh.');setBusy(false);return}
   const f=new FormData(e.target);const email=String(f.get('email')).trim();accessEvent('login_attempt',{email});
   const{data,error}=await sb.auth.signInWithPassword({email,password:String(f.get('password'))});
   setBusy(false);
   if(error){accessEvent('login_failed',{email});setError(error.message);return}
   try{localStorage.setItem('matig-leadmanager-email',email)}catch{}
   const t=data.session?.access_token||'';tokenRef.current=t;setToken(t);
   try{await load(t);sessionStorage.setItem('matig-session-open','1');accessEvent('login_success',{email},t)}catch(err:any){setError(err.message)}}
 async function addLead(e:any){e.preventDefault();const f=new FormData(e.target);setBusy(true);
   try{const j=await api('/api/leads',{method:'POST',body:JSON.stringify({type:'create',leadType:f.get('leadType'),company:f.get('company'),website:f.get('website'),country:f.get('country'),service:f.get('service'),score:f.get('score'),pain:f.get('pain'),contact:f.get('contact'),decisionMaker:f.get('decisionMaker'),source:f.get('source')})});
   const lead=mapLead(j.lead,[]);setLeads([lead,...leads]);setSelected(lead);setSection('Leads');markSaved()}catch(err:any){setError(err.message)}setBusy(false)}
 async function saveProfile(patch:any){
   const r=await fetch('/api/profile',{method:'PATCH',headers:{'content-type':'application/json',authorization:`Bearer ${tokenRef.current}`},body:JSON.stringify(patch)});
   const j=await r.json().catch(()=>({}));
   if(r.ok&&j.profile){setProfile(j.profile);return j.profile}
   if(j.fallback==='auth_metadata'&&sb){
     // Settings migration not run yet: save to the login's own metadata so
     // the profile still persists across refresh; columns take over later.
     const {data,error}=await sb.auth.updateUser({data:{profile_settings:{full_name:patch.full_name,phone:patch.phone,title:patch.title,bio:patch.bio,avatar_url:patch.avatar_url}}});
     if(error)throw new Error(error.message);
     const merged={...(profile as any),...patch};setProfile(merged);return merged;
   }
   throw new Error(j.error||('Save failed '+r.status));
 }
 if(booting)return <main className="loginWrap"><div className="loginCard center"><img className="logoImg" src="/logo.svg" alt="MATIG LeadManager"/><div className="spinner"/><p className="muted">Restoring your session…</p></div></main>;
 if(!token||!profile)return <main className="loginWrap">
   <section className="loginHero">
     <img className="logoImg heroLogo" src="/logo.svg" alt="MATIG LeadManager"/>
     <h1><span>Every lead, draft</span><span>and reply, in one</span><span className="accent">private workspace.</span></h1>
     <p>Researched prospects, approval queue, meetings and follow-ups for MATIG Technologix, managed by {OWNER_CREDIT}.</p>
     <ul className="heroList"><li>✓ Leads stay saved after refresh</li><li>✓ Approve drafts before any send</li><li>✓ Meetings, deadlines &amp; replies tracked</li></ul>
   </section>
   <form className="loginCard" onSubmit={login}>
     <p className="eyebrow">{OWNER_CREDIT}</p><h2>Team Login</h2>
     <p className="muted">Sign in once — your session and data stay saved after refresh.</p>
     <label>Email</label><input name="email" type="email" required autoComplete="email" placeholder="mehboob@matigtechnologix.online" defaultValue={typeof window!=='undefined'?localStorage.getItem('matig-leadmanager-email')||'':''}/>
     <label>Password</label>
     <div className="pwRow"><input name="password" type={showPw?'text':'password'} required autoComplete="current-password" placeholder="Your password"/>
     <button type="button" className="pwToggle" onClick={()=>setShowPw(!showPw)} aria-label={showPw?'Hide password':'Show password'} aria-pressed={showPw} title={showPw?'Hide password':'Show password'}>
       {showPw
         ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>
         : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>}
     </button></div>
     {!configured&&<p className="error">Login not configured yet: add NEXT_PUBLIC_SUPABASE_ANON_KEY in Cloudflare env, then refresh this page.</p>}
     {error&&<p className="error">{error}</p>}
     <button className="btn big" type="submit" disabled={busy}>{busy?'Signing in…':'Sign In'}</button>
     <p className="muted center">Private tool. Team profiles are created by Admin. No public access.</p>
   </form></main>;
 return <div className={'app simpleApp'+(navOpen?' navExpanded':' navDotsOnly')}>
 <aside className="sideNav">
  <div className="brandBlock">
   <button type="button" className="navToggle" onClick={()=>setNavOpen(!navOpen)} aria-expanded={navOpen} aria-controls="featuresNav"
    aria-label={navOpen?'Collapse features menu':'Expand features menu'} title={navOpen?'Collapse menu':'Expand menu'}>
    <span aria-hidden="true">{navOpen?'‹':'›'}</span>
   </button>
   <img className="logoImg" src="/logo.svg" alt="MATIG LeadManager"/></div>
  <nav id="featuresNav" className="nav dotNav" aria-label="LeadManager sections">{sections.map(s=><button key={s} className={section===s?'on':''} title={s} onClick={()=>{setSection(s);setPreview(false)}}><span className="dot" aria-hidden="true"/><span className="navLabel">{s}</span>
    {s==='Approval Queue'&&stats.waiting>0&&<span className="badge">{stats.waiting}</span>}</button>)}</nav>
  <div className="sideFoot"><span className="credit">{OWNER_CREDIT}</span></div>
 </aside>
 <div className="contentWrap">
 <header className="simpleTop">
  <div className="topTools">
   <div className="globalSearch"><span aria-hidden="true">⌕</span><input value={query} placeholder="Search leads" aria-label="Search leads" onChange={e=>{setQuery(e.target.value);setPreview(false);if(!['Leads','Approval Queue'].includes(section))setSection('Leads')}}/></div>
   {(section==='Leads'||section==='Add Lead'||section==='Dashboard')&&<button className="btn addLeadBtn" onClick={()=>setSection('Add Lead')}>+ New lead</button>}
   <div className="userChip">{profile.avatar_url?<img className="avatar avatarImg" src={profile.avatar_url} alt="Profile picture"/>:<span className="avatar">{(profile.full_name||profile.email||'M').slice(0,1).toUpperCase()}</span>}
   <span><b>{profile.full_name||'Team member'}</b><small>{profile.title?profile.title+' • ':''}{profile.role.replace('_',' ')}</small></span></div>
   <button className="btn ghost signOut" onClick={async()=>{await sb?.auth.signOut();tokenRef.current='';setToken('');setProfile(null)}}>Sign Out</button>
  </div>
 </header>
 <main className="main">{!preview&&<div className="top"><div><p className="dateLine">{new Date().toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})}</p><h1>{section}</h1><p className="muted">Goal: at least 1 paying ongoing client, $500+/month target. {saveState&&<span className="saveState">{saveState}</span>}</p></div>
{section==='Approval Queue'&&stats.waiting>0&&<button className="btn" onClick={()=>setCountAll(5)}>{countAll?`Approve all in ${countAll}s — tap again to cancel`:`Approve All (${stats.waiting})`}</button>}</div>}
  {error&&<p className="error">{error} <button className="linkBtn" onClick={()=>setError('')}>dismiss</button></p>}
  {section==='Dashboard'&&<div className="dashboardClean">
   <div className="cards">
   <button type="button" className="card stat statBtn" onClick={()=>setSection('Leads')}><div className="num">{stats.total}</div><div className="muted">Total leads</div><span className="statIcon">◎</span></button>
   <button type="button" className="card stat statBtn" onClick={()=>setSection('Approval Queue')}><div className="num">{stats.waiting}</div><div className="muted">Drafts waiting approval</div><span className="statIcon">✎</span></button>
   <button type="button" className="card stat statBtn" onClick={()=>{setFStatus('approved');setSection('Leads')}}><div className="num">{stats.approved}</div><div className="muted">Approved, ready to send</div><span className="statIcon">✓</span></button>
   <button type="button" className="card stat statBtn" onClick={()=>setSection('Sent / Replies')}><div className="num">{stats.replies}</div><div className="muted">Replies</div><span className="statIcon">✉</span></button></div>
   <div className="dashGrid">
    <section className="panel dashPanel"><div className="dashHead"><div><p className="eyebrow">Pipeline</p><h2>Lead stages</h2></div><button className="btn ghost small" onClick={()=>setSection('Leads')}>View all leads</button></div>
     <div className="pipelineList">{['new','researched','draft_ready','assigned','approved','sent','replied','meeting','client','declined'].map(st=>{const n=leads.filter(l=>l.status===st).length;return <button type="button" key={st} className="pipelineRow" onClick={()=>{setFStatus(st);setSection('Leads')}}>
      <span className={'pill st-'+st}>{st.replace('_',' ')}</span><span className="pipelineBar"><em style={{width:(stats.total?Math.max(2,Math.round(n/stats.total*100)):0)+'%'}}/></span><b>{n} <small className="muted">({stats.total?Math.round(n/stats.total*100):0}%)</small></b></button>})}
      <div className="pipelineRow" style={{borderTop:'1px solid #e5e7eb',paddingTop:10}}><span><b>All stages total</b></span><span className="muted">Must match total leads</span><b>{leads.length} / {stats.total}</b></div></div>
    </section>
    <section className="panel dashPanel"><div className="dashHead"><div><p className="eyebrow">Priority</p><h2>Top leads</h2></div><button className="btn ghost small" onClick={()=>setSection('Approval Queue')}>Approvals{stats.waiting?` (${stats.waiting})`:''}</button></div>
     <div className="topLeadList">{[...leads].sort((a,b)=>b.score-a.score).slice(0,5).map(l=><button type="button" key={l.id} className="topLead" onClick={()=>{setSelected(l);setSection('Leads');setPreview(true)}}>
      <span className="topLeadAvatar">{l.company.slice(0,1).toUpperCase()}</span><span className="topLeadMain"><b>{l.company}</b><small>{[l.service,l.country].filter(Boolean).join(' • ')||'Lead'}</small></span>
      <span className={'pill st-'+l.status}>{l.status.replace('_',' ')}</span><b className="topLeadScore">{l.score}</b></button>)}
      {leads.length===0&&<p className="muted">No leads yet. Add the first lead to start.</p>}</div>
     <div className="quickActions">
      <button className="btn" onClick={()=>setSection('Add Lead')}>+ Add Lead</button>
      <button className="btn ghost" onClick={()=>setSection('Meetings')}>Meetings</button>
      <button className="btn ghost" onClick={()=>setSection('Follow-ups')}>Follow-ups</button>
      <button className="btn ghost" onClick={async()=>{try{await load(tokenRef.current);markSaved('Updated ✓')}catch(e:any){setError(e.message)}}}>↻ Refresh</button>
     </div>
    </section>
   </div>
  </div>}
  {(section==='Leads'||section==='Approval Queue')&&<>
   {!preview&&<div className="filterBar">
    <div className="searchBox"><span aria-hidden="true">⌕</span><input placeholder="Search company, contact, website, pain…" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Search leads"/>{query&&<button className="clearX" onClick={()=>setQuery('')} aria-label="Clear search">×</button>}</div>
    <select value={fStatus} onChange={e=>setFStatus(e.target.value)} aria-label="Filter by status"><option value="all">All statuses</option>{['new','researched','draft_ready','assigned','approved','sent','replied','meeting','client','declined'].map(x=><option key={x} value={x}>{x.replace('_',' ')}</option>)}</select>
    <select value={fService} onChange={e=>setFService(e.target.value)} aria-label="Filter by service"><option value="all">All services</option>{services.map(x=><option key={x} value={x}>{x}</option>)}</select>
    <select value={fScore} onChange={e=>setFScore(Number(e.target.value))} aria-label="Minimum score"><option value={0}>Any score</option><option value={50}>Score 50+</option><option value={70}>Score 70+</option><option value={85}>Score 85+</option></select>
    <select value={sortBy} onChange={e=>setSortBy(e.target.value)} aria-label="Sort leads"><option value="score">Top score first</option><option value="company">Company A–Z</option><option value="status">Status</option></select>
    {(query||fStatus!=='all'||fService!=='all'||fScore>0)&&<button className="btn ghost small" onClick={()=>{setQuery('');setFStatus('all');setFService('all');setFScore(0)}}>Clear filters</button>}
    <button className="btn ghost small" onClick={async()=>{try{await load(tokenRef.current);markSaved('Updated ✓')}catch(e:any){setError(e.message)}}}>↻ Refresh</button>
   </div>}
   <LeadPanel leads={section==='Approval Queue'?filtered.filter(l=>['draft_ready','assigned','approved'].includes(l.status)):filtered} page={page} setPage={setPage} total={leads.length}
    selected={selected} setSelected={setSelected} preview={preview} setPreview={setPreview} update={persist} editDraft={editDraft} sender={sender} setSender={setSender} count={count} setCount={setCount} api={api} markSaved={markSaved} setError={setError} saveState={saveState} team={team} notes={notes} setNotes={setNotes}/></>}
  {section==='Add Lead'&&<form className="panel formGrid" onSubmit={addLead}>
   <div className="span2"><label>Add Lead Type *</label><select name="leadType" value={leadType} onChange={e=>setLeadType(e.target.value)}><option value="new">New Lead</option><option value="researched">Researched Lead</option></select></div>
   <div><label>Company *</label><input name="company" required placeholder="Company name"/></div>
   <div><label>Website * (auto checked)</label><input name="website" required placeholder="https://example.com"/></div>
   <div><label>Country</label><select name="country"><option value="">Select country</option>{['United States','United Kingdom','Australia','Canada','Germany','France','Netherlands','UAE','Pakistan','Other'].map(c=><option key={c}>{c}</option>)}</select></div>
   <div><label>Service (optional, auto after research)</label><select name="service"><option value="">Auto select after research</option><option>Customer Support</option><option>QA</option><option>Web Development</option><option>Social Media</option><option>Lead Generation</option><option>Graphic Design</option><option>Digital Marketing</option><option>White-label</option></select></div>
   {leadType==='researched'&&<div><label>Score *</label><input name="score" type="number" min="0" max="100" placeholder="0-100" required/></div>}
   <div><label>Source</label><select name="source"><option>Manual</option><option>Meta Ad Library</option><option>LinkedIn</option><option>Facebook</option><option>Website</option><option>Referral</option></select></div>
   {leadType==='researched'&&<div><label>Decision maker</label><input name="decisionMaker" placeholder="Name + role"/></div>}
   <div><label>Contact email</label><input name="contact" placeholder="Public business email"/></div>
   {leadType==='researched'?<div className='span2'><label>Pain evidence * simple clear</label><textarea name='pain' rows={3} required placeholder='Main problem, proof, date/source'/></div>:<div className='span2'><label>Note for research (optional)</label><textarea name='pain' rows={2} placeholder='Any note. Research will find pain evidence within 24 hours.'/></div>}
   <button className="btn" disabled={busy}>{busy?'Checking website & saving…':'Add Lead'}</button></form>}
  {section==='Sent / Replies'&&<div className="panel"><h2>Replies inbox</h2><p className="muted">All business email sent/reply access for permitted team. Open lead to add internal note on sent/reply. Declined leads stop follow-ups.</p>
   {leads.filter(l=>['sent','replied','declined'].includes(l.status)).length===0&&<p className="muted">Nothing sent yet.</p>}
   {leads.filter(l=>['sent','replied','declined','approved'].includes(l.status)).map(l=><div key={l.id} style={{borderTop:'1px solid #eef1f4',padding:'10px 0'}}><b>{l.company}</b> <span className={'pill st-'+l.status}>{l.status}</span><p className='muted'>From business email: mehboob@matigtechnologix.online / Saqib / Komal • To: {l.contact||l.company}</p><p><b>{l.draftSubject||'No subject'}</b></p><p>{l.draft||'Message body will show after send/reply sync.'}</p></div>)}</div>}
  {section==='Follow-ups'&&<div className="panel"><h2>Follow-ups</h2><p>Day 3 and Day 7 drafts prepared automatically. Approval required before every send.</p></div>}
  {section==='Meetings'&&<Meetings leads={leads} api={api} markSaved={markSaved} setError={setError}/>}
  {section==='Team & Permissions'&&<Team api={api} profile={profile} team={team} setTeam={setTeam} markSaved={markSaved} setError={setError} activity={activity} setActivity={setActivity}/>}
  {section==='Integrations'&&<Integrations/>}
  {section==='Settings'&&<Settings key={profile.id} profile={profile} sb={sb} saveProfile={saveProfile} markSaved={markSaved} setError={setError}/>}
  {section==='Feature Requests'&&<FeatureRequests api={api} items={featureRequests} setItems={setFeatureRequests} team={team} profile={profile} markSaved={markSaved} setError={setError}/>}
  {section==='Deleted Leads'&&<div className='panel'><h2>Deleted Leads</h2><p className='muted'>Only Admin and SuperAdmin can see deleted leads. Requester cannot recover.</p>{leads.filter((l:any)=>l.deletedAt).map((l:any)=><p key={l.id}><b>{l.company}</b> deleted {new Date(l.deletedAt).toLocaleString()}</p>)}</div>}
  {section==='Feedback / Bugs'&&<Feedback api={api} items={feedback} setItems={setFeedback} markSaved={markSaved} setError={setError}/>}
 </main></div></div>
}
const PERMISSIONS=[['approve','Approve drafts'],['assign','Assign reviewers'],['send','Send email'],['manage_team','Manage team'],['view_activity','View activity'],['assigned_only','Assigned leads only'],['email_access','All business email sent/reply'],['internal_notes','Internal notes']];
function Team({api,profile,team,setTeam,markSaved,setError,activity,setActivity}:any){
 const canManage=['admin','super_admin'].includes(profile.role)||profile.is_owner_secret;
 const[loading,setLoading]=useState(true);const[creating,setCreating]=useState(false);
 const[name,setName]=useState('');const[email,setEmail]=useState('');const[password,setPassword]=useState('');
 const[role,setRole]=useState('employee');const[perms,setPerms]=useState<any>({approve:true,assign:true,send:false,manage_team:false,view_activity:false});
 const[created,setCreated]=useState('');
 async function refresh(){try{const j=await api('/api/team');setTeam(j.team||[])}catch(e:any){setError(e.message)}setLoading(false)}
 useEffect(()=>{refresh()},[]);
 async function create(e:any){e.preventDefault();setCreating(true);setError('');setCreated('');
  try{const j=await api('/api/team',{method:'POST',body:JSON.stringify({full_name:name.trim(),email:email.trim(),password,role,permissions:perms})});
   if(j.team)setTeam(j.team);else if(j.profile)setTeam([...team,j.profile]);
   setCreated(j.needsConfirm
     ?`${j.profile.full_name||j.profile.email} created. They confirm their email once, then sign in with the temporary password. They now appear in Assign reviewer.`
     :`${j.profile.full_name||j.profile.email} created and now appears in Assign reviewer. Share the temporary password with them directly.`);
   setName('');setEmail('');setPassword('');markSaved('User created ✓');
  }catch(err:any){setError(err.message);refresh()}
  setCreating(false)}
 async function patchUser(id:string,patch:any){
  try{const j=await api('/api/team',{method:'PATCH',body:JSON.stringify({id,...patch})});
   if(j.team)setTeam(j.team);markSaved();
  }catch(err:any){setError(err.message);refresh()}}
 const roleLabel=(r:string)=>String(r||'').replace('_',' ');
 return <div className="teamWrap">
  <div className="panel">
   <h2>Team users ({team.length})</h2>
   <p className="muted">Every user created here appears in the Assign reviewer dropdown on each lead.</p>
   {loading&&team.length===0&&<p className="muted">Loading team…</p>}
   {!loading&&team.length===0&&<p className="muted">No team users yet. Create the first user below.</p>}
   <div className="teamList">{team.map((t:any)=><div className="teamRow" key={t.id}>
    {t.avatar_url?<img className="avatar avatarImg" src={t.avatar_url} alt=""/>:<span className="avatar">{(t.full_name||t.email||'T').slice(0,1).toUpperCase()}</span>}
    <span className="teamMain"><b>{t.full_name||t.email}</b><small>{t.email}{t.title?' • '+t.title:''}</small>
</span>
    {canManage
     ?<span className="teamEdit">
       <select value={t.role} disabled={t.is_owner_secret||t.id===profile.id} aria-label={'Role for '+(t.full_name||t.email)}
        onChange={e=>patchUser(t.id,{role:e.target.value})}>
        <option value="employee">Employee</option><option value="manager">Manager</option><option value="semi_admin">Semi-Admin</option><option value="admin">Admin</option><option value="super_admin">SuperAdmin</option></select>
       <span className="permChecks">{PERMISSIONS.map(([k,label])=><label key={k} className="checkLabel">
        <input type="checkbox" checked={!!(t.permissions&&t.permissions[k])}
         onChange={e=>patchUser(t.id,{permissions:{...(t.permissions||{}),[k]:e.target.checked}})}/>{label}</label>)}</span>
      </span>
     :<span className="pill">{roleLabel(t.role)}</span>}
   </div>)}</div>
   <div className="cards two roleCards">{['Admin — full access','Semi-Admin — review all, cannot edit design/settings','Manager — assign, approve, send','Employee — assigned leads only'].map(r=><div className="card" key={r}><span className="pill">{r}</span></div>)}</div>
  </div>
  {canManage?<form className="panel" onSubmit={create}><h2>Create team user</h2>
   <p className="muted">Set a temporary password and share it with the team member directly. They sign in with their email and that password.</p>
   <label>Full name *</label><input value={name} onChange={e=>setName(e.target.value)} required maxLength={120} placeholder="Team member name"/>
   <label>Email *</label><input value={email} onChange={e=>setEmail(e.target.value)} required type="email" placeholder="team@matigtechnologix.online"/>
   <label>Temporary password *</label><input value={password} onChange={e=>setPassword(e.target.value)} required type="text" minLength={8} autoComplete="off" placeholder="At least 8 characters"/>
   <label>Role</label><select value={role} onChange={e=>setRole(e.target.value)}>
    <option value="employee">Employee</option><option value="manager">Manager</option><option value="semi_admin">Semi-Admin</option><option value="admin">Admin</option><option value="super_admin">SuperAdmin</option></select>
   <label>Permissions</label>
   <div className="permChecks">{PERMISSIONS.map(([k,label])=><label key={k} className="checkLabel">
    <input type="checkbox" checked={!!perms[k]} onChange={e=>setPerms({...perms,[k]:e.target.checked})}/>{label}</label>)}</div>
   <button className="btn" disabled={creating}>{creating?'Creating…':'Create User'}</button>
   {created&&<p className="muted">{created}</p>}
  </form>
  :<div className="panel"><h2>Create team user</h2><p className="muted">Only Admin can create team users and change permissions.</p></div>}
  {profile.is_owner_secret&&<div className="panel"><h3>Owner Activity</h3>
   <button className="btn ghost" onClick={async()=>{try{const j=await api('/api/activity');setActivity(j.activity)}catch(e:any){setError(e.message)}}}>Load Activity Report</button>
   {activity.slice(0,100).map((a:any)=>{const m=a.metadata||{};const who=m.profile_name||a.profiles?.full_name||m.profile_email||a.profiles?.email||m.email_attempted||'Unknown visitor';const where=[m.city,m.region,m.country].filter(Boolean).join(', ');const detail=m.lead_company?('Lead: '+m.lead_company):m.section?('Section: '+m.section):'';return <p key={a.id} className="muted">{new Date(a.created_at).toLocaleString()} • {who} • {String(a.action||'').replaceAll('_',' ')}{detail?' • '+detail:''}{where?' • '+where:''}{m.device?' • '+m.device+' / '+m.browser+' / '+m.os:''}{a.action==='heartbeat'?' • active '+a.active_seconds+'s idle '+a.idle_seconds+'s':''}</p>})}
  </div>}
 </div>
}

function Feedback({api,items,setItems,markSaved,setError}:any){
 const[text,setText]=useState('');const[kind,setKind]=useState('bug');
 return <div className="panel"><h2>Feedback / Bug Report</h2>
  <label>Type</label><select value={kind} onChange={e=>setKind(e.target.value)}><option value="bug">Bug</option><option value="suggestion">Suggestion</option></select>
  <label>Details</label><textarea rows={4} value={text} onChange={e=>setText(e.target.value)} placeholder="Describe bug or suggestion"/>
  <button className="btn" onClick={async()=>{try{const j=await api('/api/leads',{method:'POST',body:JSON.stringify({type:'feedback',kind,body:text})});
    setItems([j.feedback,...items]);setText('');markSaved('Submitted ✓')}catch(e:any){setError(e.message)}}}>Submit</button>
  <p className="muted">Reply signed {OWNER_CREDIT}. Fix work starts after report.</p>
  {items.map((f:any)=><div className="lead" key={f.id}><span className="pill">{f.kind}</span> <span className="pill">{f.status}</span>
   <div>{f.body}</div><div className="muted">{f.created_at?new Date(f.created_at).toLocaleString():''}</div></div>)}
 </div>
}
function Integrations(){const[items,setItems]=useState<any[]>([]);useEffect(()=>{fetch('/api/integrations').then(r=>r.json()).then(j=>setItems(j.integrations||[]))},[]);
 return <div className="cards">{items.map(x=><div className="card" key={x.provider}><b>{x.label}</b><p className="muted">{x.method}</p><span className={'pill '+(x.connected?'st-approved':'')}>{x.connected?'Connected':'Not connected'}</span></div>)}</div>}
function LeadPanel({leads,selected,setSelected,preview,setPreview,update,editDraft,sender,setSender,count,setCount,api,markSaved,setError,saveState,page,setPage,total,team,notes,setNotes}:any){const[noteText,setNoteText]=useState('');const[noteVis,setNoteVis]=useState('assigner_admin');const[noteTo,setNoteTo]=useState('');
 const perPage=25;const pages=Math.max(1,Math.ceil(leads.length/perPage));const cur=Math.min(page||1,pages);
 const rows=leads.slice((cur-1)*perPage,cur*perPage);
 const initials=(n:string)=>n.split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase()||'L';
 const scoreCls=(v:number)=>v>=85?'hi':v>=70?'mid':v>=50?'low':'min';
 const open=(l:Lead)=>{setSelected(l);setPreview(true);window.scrollTo({top:0,behavior:'smooth'})};
 if(leads.length===0)return <div className="panel emptyState"><div className="emptyIcon">◎</div><h2>No leads match</h2><p className="muted">Try clearing filters, or Add Lead — manual leads stay saved after refresh.</p></div>;
 if(preview&&selected)return <div className="previewWrap">{detailPanel()}</div>;
 return <div className="leadsGrid"><div className="panel leadTableWrap">
  <div className="tableHead"><div><p className="eyebrow">Pipeline</p><h2>Leads</h2><p className="muted">{leads.length} of {total} leads • page {cur} of {pages} • click a lead for full preview</p></div>
  <div className="headChips"><span className="headChip"><b>{leads.filter((l:Lead)=>l.score>=85).length}</b> high score</span>
  <span className="headChip"><b>{leads.filter((l:Lead)=>['draft_ready','assigned'].includes(l.status)).length}</b> waiting approval</span>
  <span className="headChip"><b>{leads.filter((l:Lead)=>l.status==='approved').length}</b> approved</span></div></div>
  <div className="tableScroll"><table className="leadTable"><thead><tr><th>Company</th><th>Service</th><th>Country</th><th>Score</th><th>Status</th><th>Reviewer</th><th></th></tr></thead>
  <tbody>{rows.map((l:Lead)=><tr key={l.id} className={selected?.id===l.id?'sel':''} onClick={()=>open(l)} tabIndex={0}
    onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open(l)}}} aria-selected={selected?.id===l.id}>
   <td data-label="Company"><div className="companyCell"><span className="coAvatar">{initials(l.company)}</span><span><b>{l.company}</b><small>{l.website||l.contact||'—'}</small></span></div></td>
   <td data-label="Service">{l.service||'—'}</td><td data-label="Country">{l.country||'—'}</td>
   <td data-label="Score"><span className={'scoreBadge '+scoreCls(l.score)}>{l.score}</span><span className="scoreBar"><i style={{width:Math.min(100,Math.max(0,l.score))+'%'}}/></span></td>
   <td data-label="Status"><span className={'pill st-'+l.status}>{l.status.replace('_',' ')}</span></td>
   <td data-label="Reviewer">{l.reviewer||<span className="muted">Unassigned</span>}</td>
   <td className="chev"><span className="viewBtn">View ›</span></td></tr>)}</tbody></table></div>
  {pages>1&&<div className="pager"><button className="btn ghost small" disabled={cur<=1} onClick={()=>setPage(cur-1)}>← Prev</button>
   <span className="muted">Showing {(cur-1)*perPage+1}–{Math.min(leads.length,cur*perPage)} of {leads.length}</span>
   <button className="btn ghost small" disabled={cur>=pages} onClick={()=>setPage(cur+1)}>Next →</button></div>}
 </div>
 </div>
 function detailPanel(){if(!selected)return null;
  const site=selected.website?(selected.website.startsWith('http')?selected.website:'https://'+selected.website):'';
  const detail=(label:string,value:any)=><div className="sideRow"><small>{label}</small><span>{value||'—'}</span></div>;
  const stage=selected.status==='approved'?'Approved':selected.status==='sent'?'Sent':selected.status==='replied'?'Replied':selected.draft?'Draft ready':'Researched';
  const nextTitle=selected.status==='approved'?'Send approved draft':selected.draft?'Review and approve draft':'Prepare outreach draft';
  const nextText=selected.status==='approved'?'This draft is approved. Choose the sender account, then send through Zoho when outreach is cleared.':selected.draft?'Check the pain evidence and draft, assign a reviewer, then approve with the 5-second safety confirmation.':'Use the pain evidence below to prepare a personalized draft for review.';
  const timeline=[
   {icon:'◎',title:'Lead researched',text:(selected.source||'Research source')+' • Added by '+selected.addedBy,done:true},
   {icon:'✎',title:selected.draft?'Outreach draft ready':'Draft pending',text:selected.draftSubject||'No draft subject yet',done:!!selected.draft},
   {icon:'✓',title:'Approval',text:['approved','sent','replied'].includes(selected.status)?'Draft approved':'Waiting for reviewer approval',done:['approved','sent','replied'].includes(selected.status)},
   {icon:'✉',title:'Send / reply',text:selected.status==='replied'?'Client replied':selected.status==='sent'?'Message sent':'Not sent yet',done:['sent','replied'].includes(selected.status)},
  ];
  return <article className="crmPreview">
  <div className="crmTopBar">
   <button className="btn ghost small backBtn" onClick={()=>setPreview(false)}>← Back to Leads</button>
   <span className="crmCrumb">Leads <span aria-hidden="true">/</span> <b>{selected.company}</b> <span aria-hidden="true">/</span> Overview</span>
   <span className={'pill st-'+selected.status}>{selected.status.replace('_',' ')}</span>
  </div>
  <header className="crmHero">
   <span className="coAvatar heroAvatar">{initials(selected.company)}</span>
   <div className="crmHeroText">
    <p className="crmEyebrow">Lead overview</p>
    <h2>{selected.company} <span className="leadTag">Lead</span></h2>
    <p className="crmHeroSub">{selected.service||'Service not set'}{selected.country?' • '+selected.country:''}{selected.source?' • via '+selected.source:''}</p>
    <div className="crmHeroChips">
     <span className="heroChip hot">{selected.score>=85?'Hot lead':selected.score>=70?'Strong lead':'Researched lead'}</span>
     {selected.service&&<span className="heroChip">{selected.service}</span>}
     {selected.country&&<span className="heroChip">{selected.country}</span>}
    </div>
    <div className="crmHeroMeta">
     {selected.contact&&<span>✉ {selected.contact}</span>}
     {site&&<a href={site} target="_blank" rel="noreferrer">↗ {selected.website.replace(/^https?:\/\//,'').replace(/\/$/,'')}</a>}
     <span>Reviewer: {selected.reviewer||'Unassigned'}</span>
    </div>
   </div>
   <div className="heroGlass">
    <div className="heroScore">
     <div className={'scoreRing '+scoreCls(selected.score)} style={{'--score':Math.min(100,Math.max(0,selected.score))} as any}>
      <span><b>{selected.score}</b><small>/ 100</small></span>
     </div>
     <div><small>Lead Score</small><b>{selected.score}</b><span>{selected.score>=85?'Hot':selected.score>=70?'Strong':'Developing'}</span></div>
    </div>
    <div className="heroGlassCell"><small>Stage</small><b>{stage}</b><span>{selected.status.replace('_',' ')}</span><i className="stageBar"><em style={{width:(selected.status==='replied'?100:selected.status==='sent'?82:selected.status==='approved'?64:selected.draft?46:28)+'%'}}/></i></div>
    <div className="heroGlassCell"><small>Source</small><b>{selected.source||'—'}</b><span>Research evidence</span></div>
    <div className="heroGlassCell"><small>Reviewer</small><b>{selected.reviewer||'Unassigned'}</b><span>{selected.addedBy}</span></div>
   </div>
  </header>

  <div className="crmGrid">
   <section className="crmCard timelineCard">
    <div className="crmCardHead"><span className="crmCardIcon">◷</span><div><h3>Timeline Activity</h3><p>Current workflow for this lead</p></div></div>
    <div className="timeline">
     {timeline.map((t,i)=><div className={'timelineItem '+(t.done?'done':'')} key={t.title}>
      <span className="timelineIcon">{t.icon}</span>
      <div><b>{t.title}</b><p>{t.text}</p></div>
      <small>Step {i+1}<br/>{new Date(selected.createdAt||Date.now()).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}</small>
     </div>)}
    </div>
   </section>

   <section className="crmCard painCard">
    <div className="crmCardHead"><span className="crmCardIcon warn">◎</span><div><h3>Pain Evidence</h3><p>Why this lead, in their customers' words</p></div>
     <span className="evidenceTag">{selected.score>=85?'High signal':'Research signal'}</span></div>
    {selected.pain?<div className="painQuote"><span aria-hidden="true">“</span><p className="painText">{selected.pain.length>260?selected.pain.slice(0,260)+'…':selected.pain}</p></div>
     :<p className="muted">No pain evidence recorded yet. Add exact customer evidence before outreach.</p>}
    <div className="painFoot"><span>Source: {selected.source||'—'}</span><span>Score {selected.score}/100</span></div>
   </section>

   <section className="crmCard nextCard">
    <div className="crmCardHead"><span className="crmCardIcon">✦</span><div><h3>Next Best Action</h3><p>Review, approve, then send safely</p></div>
     <span className="evidenceTag">Recommended</span></div>
    <h4>{nextTitle}</h4><p className="nextText">{nextText}</p>
    <label>Assign reviewer</label>
    <select value={(team||[]).find((t:any)=>(t.full_name||t.email)===selected.reviewer)?.id||''} onChange={e=>{const t=(team||[]).find((x:any)=>x.id===e.target.value);update(selected.id,{reviewer:t?(t.full_name||t.email):'',reviewerId:t?t.id:null} as any)}}>
     <option value="">{(team||[]).length?'Select team member':'No team users yet — create in Team & Permissions'}</option>
     {(team||[]).map((t:any)=><option key={t.id} value={t.id}>{t.full_name||t.email} ({String(t.role||'').replace('_',' ')})</option>)}
     {selected.reviewer&&!(team||[]).some((t:any)=>(t.full_name||t.email)===selected.reviewer)&&<option value="" disabled>{selected.reviewer} (previous)</option>}
    </select>
    <label>Sender account</label>
    <select value={sender} onChange={e=>setSender(e.target.value)}><option>mehboob@matigtechnologix.online</option><option>Saqib Zoho account</option><option>Komal Zoho account</option><option>Future Google account</option></select>
    <div className="crmActions">
     <button className="btn ghost" onClick={()=>setCount(0)}>Edit / Cancel</button>
     {selected.status!=='approved'
      ?<button className="btn" disabled={!selected.draft||!selected.draftSubject} title={!selected.draft?'Add draft first':''} onClick={()=>setCount(count?0:5)}>{count?`Confirm approve in ${count}s — tap to cancel`:'Approve draft →'}</button>
      :<button className="btn" onClick={async()=>{try{const j=await api('/api/send',{method:'POST',body:JSON.stringify({leadId:selected.id,sender})});markSaved(j.testMode?'Test sent ✓':'Sent ✓')}catch(e:any){setError(e.message)}}}>Send via Zoho →</button>}
    </div>
    <div className="crmActions"><button className="btn ghost" onClick={async()=>{try{await api('/api/leads',{method:'POST',body:JSON.stringify({type:'urgent_research',leadId:selected.id,action:'request'})});markSaved('Urgent research requested. Admin/SuperAdmin notified in tool ✓')}catch(e:any){setError(e.message)}}}>Urgent Research</button>
<button className="btn ghost" onClick={async()=>{if(!confirm('Delete request will go to Admin and SuperAdmin. Both must approve.'))return;try{await api('/api/leads',{method:'POST',body:JSON.stringify({type:'delete_request',leadId:selected.id})});markSaved('Delete request sent ✓')}catch(e:any){setError(e.message)}}}>Request Delete</button></div>
    <p className="muted draftNote">Approval uses a 5-second safety timer. Until DKIM + exact go, send is test-only to Mehboob inbox.</p>
   </section>

   <section className="crmCard draftCard composerCard">
    <div className="crmCardHead"><span className="crmCardIcon">✉</span><div><h3>Email Composer</h3><p>Personalized draft — auto-saves as you type</p></div>
     <span className="saveState draftSave">{saveState}</span></div>
    <div className="composerRow"><span>To</span><b>{selected.contact||selected.company}</b></div>
    <label>Subject</label>
    <input className="draftSubject" value={selected.draftSubject||''} onChange={e=>editDraft(selected.id,{draftSubject:e.target.value})} placeholder="Email subject"/>
    <label>Message</label>
    <textarea rows={11} value={selected.draft||''} onChange={e=>editDraft(selected.id,{draft:e.target.value})} placeholder="Personalized draft… auto-saves as you type"/>
    <p className="muted draftNote">Refresh will not remove this draft. Send unlocks only after approval.</p>
   </section>

   <section className="crmCard"><div className="crmCardHead"><span className="crmCardIcon">✎</span><div><h3>Internal Notes</h3><p>Only assigner and Admin can read</p></div></div>
    {(notes||[]).filter((n:any)=>n.lead_id===selected.id).map((n:any)=><p key={n.id}><b>{n.context}</b>: {n.body}<br/><small className="muted">{new Date(n.created_at).toLocaleString()}</small></p>)}
    <label>Show note to</label><select value={noteVis} onChange={e=>setNoteVis(e.target.value)}><option value='assigner_admin'>Assigner + Admin/SuperAdmin</option><option value='public'>Public to team</option><option value='private'>Private (only me + Admin)</option><option value='specific'>Specific team member</option></select>{noteVis==='specific'&&<select value={noteTo} onChange={e=>setNoteTo(e.target.value)}><option value=''>Select team member</option>{(team||[]).map((x:any)=><option key={x.id} value={x.id}>{x.full_name||x.email}</option>)}</select>}<textarea rows={3} value={noteText} onChange={e=>setNoteText(e.target.value)} placeholder="Write internal note for assigner/Admin only"/>
    <button className="btn" onClick={async()=>{try{const j=await api('/api/leads',{method:'POST',body:JSON.stringify({type:'internal_note',leadId:selected.id,context:'lead',body:noteText,visibility:noteVis,visibleTo:noteTo||null})});setNotes([j.note,...(notes||[])]);setNoteText('');markSaved('Note saved ✓')}catch(e:any){setError(e.message)}}}>Add Internal Note</button></section>
  </div>
 </article>}
}

function FeatureRequests({api,items,setItems,team,profile,markSaved,setError}:any){
 const[title,setTitle]=useState('');const[details,setDetails]=useState('');const[reason,setReason]=useState<any>({});const[sending,setSending]=useState(false);
 const canDecide=['admin','super_admin'].includes(profile.role)||profile.is_owner_secret;
 return <div className="panel"><h2>Feature Requests</h2><p className="muted">Request a specific feature/task assigned to you. SuperAdmin sees it, can assign Admin to review. Admin/SuperAdmin approve or reject with reason.</p>
 <label>Select feature *</label><select value={title} onChange={e=>setTitle(e.target.value)}><option value=''>Select feature</option>{['Urgent Research','Internal Notes','Delete Lead','Sent / Replies','Add Lead Form','Pain Evidence','Draft Review','Team Permissions','Dashboard','Other'].map(x=><option key={x}>{x}</option>)}</select>
 <label>Details</label><textarea rows={3} value={details} onChange={e=>setDetails(e.target.value)} placeholder="Why needed, how it helps company"/>
 <button className="btn" disabled={!title||!details.trim()||sending} onClick={async()=>{if(sending)return;setSending(true);try{const j=await api('/api/leads',{method:'POST',body:JSON.stringify({type:'feature_request',title,details})});if(!j.duplicate)setItems([j.featureRequest,...items]);setTitle('');setDetails('');markSaved(j.duplicate?'Request already exists ✓':'Request sent ✓')}catch(e:any){setError(e.message)}setSending(false)}}>{sending?'Sending…':'Send Request'}</button>
 {items.map((r:any)=><div key={r.id} style={{borderTop:'1px solid #e5e7eb',padding:'12px 0'}}><b>{r.title}</b> <span className="pill">{r.status.replace('_',' ')}</span><p>{r.details}</p>
 {r.decision_reason&&<p className="muted">Reason: {r.decision_reason}</p>}
 {canDecide&&<><label>Assign Admin to review</label><select defaultValue={r.assigned_admin_id||''} onChange={async e=>{try{const j=await api('/api/leads',{method:'POST',body:JSON.stringify({type:'feature_decision',id:r.id,assignedAdminId:e.target.value||null})});setItems(items.map((x:any)=>x.id===r.id?j.featureRequest:x));markSaved('Assigned ✓')}catch(err:any){setError(err.message)}}}>
 <option value="">Select Admin</option>{(team||[]).filter((x:any)=>['admin','super_admin'].includes(x.role)).map((x:any)=><option key={x.id} value={x.id}>{x.full_name||x.email} ({x.role})</option>)}</select>
 <label>Approve / Reject reason *</label><input value={reason[r.id]||''} onChange={e=>setReason({...reason,[r.id]:e.target.value})} placeholder="Reason required"/>
 <button className="btn" onClick={async()=>{try{const j=await api('/api/leads',{method:'POST',body:JSON.stringify({type:'feature_decision',id:r.id,decision:'approved',reason:reason[r.id]})});setItems(items.map((x:any)=>x.id===r.id?j.featureRequest:x));markSaved('Approved ✓')}catch(err:any){setError(err.message)}}}>Approve</button>{' '}
 <button className="btn ghost" onClick={async()=>{try{const j=await api('/api/leads',{method:'POST',body:JSON.stringify({type:'feature_decision',id:r.id,decision:'rejected',reason:reason[r.id]})});setItems(items.map((x:any)=>x.id===r.id?j.featureRequest:x));markSaved('Rejected ✓')}catch(err:any){setError(err.message)}}}>Reject</button></>}
 </div>)}
 </div>
}
function Meetings({leads,api,markSaved,setError}:any){
 const[items,setItems]=useState<any[]>([]);const[providers,setProviders]=useState<any[]>([]);
 async function load(){try{const j=await api('/api/meetings');setItems(j.meetings);setProviders(j.providers)}catch(e:any){setError(e.message)}}
 useEffect(()=>{load()},[]);
 async function book(e:any){e.preventDefault();const f=new FormData(e.target);
  try{await api('/api/meetings',{method:'POST',body:JSON.stringify({type:'book',leadId:f.get('leadId'),title:f.get('title'),provider:f.get('provider'),link:f.get('link'),startsAt:new Date(String(f.get('startsAt'))).toISOString(),deadlineAt:f.get('deadlineAt')?new Date(String(f.get('deadlineAt'))).toISOString():null,notes:f.get('notes')})});
  markSaved('Meeting booked ✓');load()}catch(err:any){setError(err.message)}}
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
   <div className="row">{['done','cancelled','rescheduled'].map(s=><button key={s} className="btn ghost small" onClick={async()=>{await api('/api/meetings',{method:'POST',body:JSON.stringify({type:'status',id:m.id,status:s})});load()}}>{s}</button>)}</div></div>)}
 </div></div>
}

function Settings({profile,sb,saveProfile,markSaved,setError}:any){
 const[name,setName]=useState(profile.full_name||'');const[phone,setPhone]=useState(profile.phone||'');
 const[title,setTitle]=useState(profile.title||'');const[bio,setBio]=useState(profile.bio||'');
 const[avatar,setAvatar]=useState(profile.avatar_url||'');const[saving,setSaving]=useState(false);const[uploading,setUploading]=useState(false);const[newPassword,setNewPassword]=useState('');
 async function pickPic(e:any){
   const file=e.target.files?.[0];e.target.value='';if(!file)return;
   if(!file.type.startsWith('image/')){setError('Please choose an image file for the profile picture.');return}
   if(file.size>5*1024*1024){setError('Profile picture must be under 5 MB.');return}
   setUploading(true);setError('');
   try{
     // Preferred: Supabase Storage bucket "avatars" (created by the settings
     // migration), one folder per user. Public URL is stored on the profile.
     const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
     const path=`${profile.id}/avatar-${Date.now()}.${ext}`;
     const up=await sb.storage.from('avatars').upload(path,file,{upsert:true,contentType:file.type});
     if(!up.error){
       const pub=sb.storage.from('avatars').getPublicUrl(path);
       setAvatar(pub.data.publicUrl);markSaved('Picture ready — press Save');
     }else{
       // Bucket not created yet: resize in the browser and store the image
       // itself on the profile so the picture still saves and persists.
       const url=await resizeImage(file,400);
       setAvatar(url);markSaved('Picture ready — press Save');
     }
   }catch(err:any){setError(err.message)}
   setUploading(false);
 }
 async function save(e:any){e.preventDefault();setSaving(true);setError('');
   try{
     await saveProfile({full_name:name.trim(),phone:phone.trim(),title:title.trim(),bio:bio.trim(),avatar_url:avatar||null});
     markSaved();
   }catch(err:any){setError(err.message)}
   setSaving(false);
 }
 return <form className="panel settingsPanel" onSubmit={save}><h2>My Profile</h2>
  <p className="muted">Your profile data is shown in the top bar. Email is your login and role is assigned by Admin, so those two cannot be changed here.</p>
  <div className="settingsGrid"><div className="picCol">
   {avatar?<img className="profilePic" src={avatar} alt="Profile picture"/>
     :<span className="profilePic profilePicFallback">{(name||profile.email||'M').slice(0,1).toUpperCase()}</span>}
   <label className="btn ghost small picBtn">{uploading?'Uploading…':'Upload Picture'}
     <input type="file" accept="image/*" hidden onChange={pickPic} disabled={uploading}/></label>
   {avatar&&<button type="button" className="btn ghost small" onClick={()=>setAvatar('')}>Remove Picture</button>}
   <p className="muted small">JPG/PNG/WebP, under 5 MB. Saved with your profile.</p>
  </div><div>
   <label>Full name *</label><input value={name} onChange={e=>setName(e.target.value)} required maxLength={120} placeholder="Muhammad Mehboob"/>
   <label>Email (login)</label><input value={profile.email} disabled/>
   <label>Role</label><input value={profile.role.replace('_',' ')} disabled/>
   <label>Title</label><input value={title} onChange={e=>setTitle(e.target.value)} maxLength={120} placeholder="Project Manager"/>
   <label>Phone</label><input value={phone} onChange={e=>setPhone(e.target.value)} maxLength={40} placeholder="+92 …" autoComplete="tel"/>
   <label>Bio</label><textarea rows={4} value={bio} onChange={e=>setBio(e.target.value)} maxLength={1000} placeholder="Short intro shown with your profile"/>
   <button className="btn" disabled={saving||uploading}>{saving?'Saving…':'Save Profile'}</button>
   <label>Change password</label><input type="password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="New password, minimum 8 characters" autoComplete="new-password"/>
   <button type="button" className="btn ghost" onClick={async()=>{if(newPassword.length<8){setError('Password must be at least 8 characters');return}const{error}=await sb.auth.updateUser({password:newPassword});if(error)setError(error.message);else{setNewPassword('');markSaved('Password changed ✓')}}}>Change Password</button>
  </div></div></form>
}
function resizeImage(file:File,max:number):Promise<string>{
 return new Promise((resolve,reject)=>{
  const img=new Image();const url=URL.createObjectURL(file);
  img.onload=()=>{URL.revokeObjectURL(url);
    const scale=Math.min(1,max/Math.max(img.width,img.height));
    const c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));
    const ctx=c.getContext('2d');if(!ctx){reject(new Error('Could not process image'));return}
    ctx.drawImage(img,0,0,c.width,c.height);
    resolve(c.toDataURL('image/jpeg',0.85));};
  img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Could not read that image'))};
  img.src=url;
 });
}

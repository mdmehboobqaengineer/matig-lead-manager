// Import leads into Supabase (service role, env only). Usage:
//   SUPABASE_SERVICE_ROLE_KEY=... node scripts/import-leads.mjs /path/to/leads-import.json
// Payload: {leads:[{external_key,company,website,country,service,score,status,pain_evidence,contact,decision_maker,source}],drafts:[{external_key,subject,body}]}
// Lead data must NEVER be committed to the public repo; keep payload outside git.
import {createClient} from '@supabase/supabase-js';
import fs from 'node:fs';
const file=process.argv[2]; if(!file){console.error('payload path required');process.exit(1)}
const url=process.env.NEXT_PUBLIC_SUPABASE_URL||'https://olsbfenohvyobmygkkuq.supabase.co';
const key=process.env.SUPABASE_SERVICE_ROLE_KEY; if(!key){console.error('SUPABASE_SERVICE_ROLE_KEY env required (never chat/git)');process.exit(1)}
const payload=JSON.parse(fs.readFileSync(file,'utf8'));
const sb=createClient(url,key,{auth:{persistSession:false}});
let ok=0;
for(let i=0;i<payload.leads.length;i+=100){
  const batch=payload.leads.slice(i,i+100).map(l=>({...l,added_by:'Muhammad Mehboob - Project Manager'}));
  const {error,data}=await sb.from('leads').upsert(batch,{onConflict:'external_key'}).select('id,external_key');
  if(error){console.error(error);process.exit(1)} ok+=data.length; console.log('leads',ok);
}
const {data:all}=await sb.from('leads').select('id,external_key').limit(2000);
const byKey=new Map(all.map(l=>[l.external_key,l.id]));
let d=0;
for(const dr of payload.drafts||[]){
  const lead_id=byKey.get(dr.external_key); if(!lead_id) continue;
  const {error}=await sb.from('drafts').upsert({lead_id,channel:'email',subject:dr.subject,body:dr.body,status:'draft_ready'},{onConflict:'lead_id,channel'});
  if(error){console.error(error);process.exit(1)} d++;
}
const {count}=await sb.from('leads').select('*',{count:'exact',head:true});
console.log(JSON.stringify({imported:ok,drafts:d,totalInDb:count}));

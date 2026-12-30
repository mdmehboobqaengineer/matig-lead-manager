import {NextResponse} from 'next/server';
import {requireProfile} from '../../../lib/auth';
// Secret team activity: owner_secret profile only. Hidden from Admin/Semi-Admin.
export async function GET(req:Request){
  const a=await requireProfile(req); if('error' in a) return NextResponse.json({ok:false,error:a.error},{status:a.status});
  if(!a.profile.is_owner_secret) return NextResponse.json({ok:false,error:'Not found'},{status:404});
  const {data}=await a.svc.from('activity_logs').select('*,profiles(email,full_name,role)').order('created_at',{ascending:false}).limit(500);
  return NextResponse.json({ok:true,activity:data||[]});
}

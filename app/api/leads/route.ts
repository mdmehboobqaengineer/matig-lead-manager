import {NextResponse} from 'next/server';
export async function GET(){return NextResponse.json({ok:true,credit:'Muhammad Mehboob - Project Manager',note:'Connect Supabase service key to return live leads'})}
export async function POST(req:Request){const body=await req.json().catch(()=>({}));return NextResponse.json({ok:true,recorded:body.type||'lead',note:'Activity heartbeat received; persist to Supabase activity_logs in production'})}

import {NextResponse} from 'next/server';
export async function POST(req:Request){const body=await req.json().catch(()=>({}));if(!process.env.ZOHO_CLIENT_ID)return NextResponse.json({ok:false,error:'Zoho integration not connected yet. Connect Zoho OAuth in Integrations, then approved sends will go direct.'},{status:501});return NextResponse.json({ok:true,queued:body})}

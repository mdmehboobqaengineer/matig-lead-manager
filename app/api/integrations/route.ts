import {NextResponse} from 'next/server';
export async function GET(){return NextResponse.json({integrations:['zoho','google','linkedin','facebook','instagram','website','hunter','apollo','sheets'],method:'official OAuth, no password sharing'})}

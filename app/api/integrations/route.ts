import {NextResponse} from 'next/server';
export async function GET(){return NextResponse.json({integrations:[
 {provider:'zoho',label:'Zoho Mail — multiple accounts',connected:!!process.env.ZOHO_ACCESS_TOKEN,method:'official OAuth, no password sharing'},
 {provider:'google',label:'Google Mail — future team',connected:false,method:'official OAuth'},
 {provider:'linkedin',label:'LinkedIn — messages/replies/follow-ups',connected:false,method:'official OAuth; security hold until login fixed'},
 {provider:'facebook',label:'Facebook',connected:false,method:'official OAuth; checkpoint held'},
 {provider:'instagram',label:'Instagram',connected:false,method:'official OAuth'},
 {provider:'website',label:'Website / Portfolio',connected:true,method:'portfolio form to Zoho verified'},
 {provider:'hunter',label:'Hunter / Apollo',connected:false,method:'API key in secure env only'},
 {provider:'sheets',label:'Google Sheets',connected:true,method:'Sprint Tracker import source'}]})}

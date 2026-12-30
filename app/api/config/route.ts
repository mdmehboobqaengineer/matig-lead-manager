import {NextResponse} from 'next/server';
import {supabaseUrl,supabaseAnonKey} from '../../../lib/supabase';
export const dynamic='force-dynamic';
// Public config only: Supabase URL + anon (publishable) key, protected by RLS.
// Needed because NEXT_PUBLIC_* vars set as Cloudflare runtime vars never
// reach the already-built browser bundle.
export async function GET(){
  return NextResponse.json(
    {ok:true,supabaseUrl,supabaseAnonKey,configured:!!supabaseAnonKey},
    {headers:{'cache-control':'no-store'}}
  );
}

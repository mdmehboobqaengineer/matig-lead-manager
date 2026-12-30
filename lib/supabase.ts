import {createClient} from '@supabase/supabase-js';
export const supabaseUrl=process.env.NEXT_PUBLIC_SUPABASE_URL||'https://olsbfenohvyobmygkkuq.supabase.co';
export function browserClient(){const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;if(!key)throw new Error('Missing NEXT_PUBLIC_SUPABASE_ANON_KEY');return createClient(supabaseUrl,key)}

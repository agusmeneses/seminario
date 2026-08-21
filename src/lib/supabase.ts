import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error(
    'Supabase Error: Las variables VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY no están definidas en el archivo .env.'
  );
}

export const supabase = createClient(
  supabaseUrl || 'https://ozzsnkwulnjnoztnqelg.supabase.co',
  supabaseAnonKey || 'sb_publishable_eVNl9L1T00Ng2X3Ry5-DfQ_csxb4ILX'
);

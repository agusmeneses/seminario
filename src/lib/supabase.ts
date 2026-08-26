import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Configuración faltante: VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY deben estar definidas en las variables de entorno (.env o panel de Vercel).'
  );
}

export const supabase = createClient(supabaseUrl.trim(), supabaseAnonKey.trim());

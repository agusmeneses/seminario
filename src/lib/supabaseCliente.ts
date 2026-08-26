import { createClient } from '@supabase/supabase-js';

// Obtención de las variables de entorno configuradas para Supabase
const urlSupabase = import.meta.env.VITE_SUPABASE_URL;
const claveAnonimaSupabase = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Verificación y advertencia en caso de ausencia de credenciales
if (!urlSupabase || !claveAnonimaSupabase) {
  console.warn(
    'Configuración de Supabase incompleta: Asegúrate de definir VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en tu archivo .env'
  );
}

// Inicialización de la instancia principal del cliente de Supabase
export const supabaseCliente = createClient(
  urlSupabase || '',
  claveAnonimaSupabase || ''
);

// Exportación por defecto para facilitar su consumo en toda la aplicación
export default supabaseCliente;

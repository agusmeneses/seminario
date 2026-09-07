import { supabaseCliente } from './src/lib/supabaseCliente';

async function run() {
  const { data, error } = await supabaseCliente.from("Tipo_Equipo").select("*, Equipo(count)").order("TEQ_ID", { ascending: true });
  console.log(JSON.stringify({ data, error }, null, 2));
}
run();

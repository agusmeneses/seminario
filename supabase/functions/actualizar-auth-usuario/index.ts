import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.38.4'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { oldEmail, newEmail } = await req.json()

    if (!oldEmail || !newEmail) {
      throw new Error("oldEmail y newEmail son obligatorios")
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    )

    // Buscar al usuario por correo antiguo
    let page = 1;
    let userIdToUpdate = null;
    let hasMore = true;

    while (hasMore) {
      const { data: { users }, error: listError } = await supabaseClient.auth.admin.listUsers({
        page: page,
        perPage: 100
      })

      if (listError) throw listError

      if (users.length === 0) {
        hasMore = false;
        break;
      }

      const foundUser = users.find(u => u.email === oldEmail)
      if (foundUser) {
        userIdToUpdate = foundUser.id;
        break;
      }

      page++;
    }

    if (!userIdToUpdate) {
      throw new Error("No se encontró el usuario en Supabase Auth")
    }

    // Actualizar el correo
    const { data, error } = await supabaseClient.auth.admin.updateUserById(
      userIdToUpdate,
      { email: newEmail }
    )

    if (error) {
      throw error
    }

    return new Response(
      JSON.stringify({ success: true, user: data.user }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      },
    )
  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      },
    )
  }
})

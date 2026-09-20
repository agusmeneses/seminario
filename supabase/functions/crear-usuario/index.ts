import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.38.4'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: corsHeaders })
  }

  try {
    const { email, user_metadata } = await req.json()

    if (!email) {
      return new Response(
        JSON.stringify({ error: "El correo es obligatorio" }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    // Verificar si el usuario ya existe en Auth y eliminarlo para garantizar
    // que el invite sea siempre fresco (sin magic link de usuario existente)
    const { data: { users }, error: listError } = await supabaseAdmin.auth.admin.listUsers()

    if (!listError && users) {
      const existingUser = users.find((u: { email?: string }) => u.email === email)
      if (existingUser) {
        await supabaseAdmin.auth.admin.deleteUser(existingUser.id)
      }
    }

    // Invitar al usuario por correo electrónico.
    // Supabase enviará automáticamente un email con un enlace
    // para que el usuario establezca su propia contraseña.
    const { data, error } = await supabaseAdmin.auth.admin.inviteUserByEmail(
      email,
      { data: user_metadata }
    )

    if (error) {
      return new Response(
        JSON.stringify({ error: error.message }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    return new Response(
      JSON.stringify(data),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    )

  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error inesperado'
    return new Response(
      JSON.stringify({ error: message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})

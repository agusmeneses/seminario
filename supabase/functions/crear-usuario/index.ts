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
    const { email, password, user_metadata } = await req.json()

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

    // Solo un administrador activo puede crear accesos o cambiar contraseñas
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: { user: solicitante } } = await supabaseAdmin.auth.getUser(token)
    const { data: adminSolicitante } = solicitante?.email
      ? await supabaseAdmin
          .from('Admin')
          .select('ADM_LEG')
          .ilike('ADM_correo', solicitante.email)
          .eq('ADM_activo', true)
          .limit(1)
          .maybeSingle()
      : { data: null }

    if (!adminSolicitante) {
      return new Response(
        JSON.stringify({ error: "Solo un administrador puede realizar esta acción" }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 }
      )
    }

    const { data: { users }, error: listError } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 })

    if (listError) {
      return new Response(
        JSON.stringify({ error: listError.message }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    const existingUser = users.find(
      (u: { email?: string }) => u.email?.toLowerCase() === String(email).toLowerCase()
    )

    // Con contraseña: el administrador define el acceso y no se envía ningún correo
    if (password) {
      const { data, error } = existingUser
        ? await supabaseAdmin.auth.admin.updateUserById(existingUser.id, {
            password,
            email_confirm: true,
            user_metadata,
          })
        : await supabaseAdmin.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata,
          })

      if (error) {
        return new Response(
          JSON.stringify({ error: error.message }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
        )
      }

      return new Response(
        JSON.stringify({ success: true, userId: data.user?.id }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      )
    }

    // Sin contraseña: invitación por correo. Se elimina el usuario existente para
    // garantizar que el invite sea siempre fresco (sin magic link de usuario existente)
    if (existingUser) {
      await supabaseAdmin.auth.admin.deleteUser(existingUser.id)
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

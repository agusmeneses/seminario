-- Migración inicial: Creación de la tabla de empresas para el sistema PRISMA

CREATE TABLE IF NOT EXISTS public.empresas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre TEXT NOT NULL,
    razon_social TEXT,
    cuit TEXT UNIQUE,
    email TEXT,
    telefono TEXT,
    direccion TEXT,
    activo BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Habilitar Row Level Security (RLS)
ALTER TABLE public.empresas ENABLE ROW LEVEL SECURITY;

-- Política de lectura para usuarios anónimos / autenticados
CREATE POLICY "Permitir lectura de empresas"
    ON public.empresas
    FOR SELECT
    USING (true);

-- Política de inserción y actualización para usuarios autenticados
CREATE POLICY "Permitir inserción a usuarios autenticados"
    ON public.empresas
    FOR INSERT
    TO authenticated
    WITH CHECK (true);

CREATE POLICY "Permitir actualización a usuarios autenticados"
    ON public.empresas
    FOR UPDATE
    TO authenticated
    USING (true);

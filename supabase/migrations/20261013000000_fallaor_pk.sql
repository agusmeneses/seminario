-- Migración: Actualizar Primary Key en FallaOR para admitir múltiples fallas por Orden de Reparación (OR)
-- Problema previo: FallaOR tenía PRIMARY KEY ("OR_ID"), impidiendo asociar más de 1 falla a la misma OR.
-- Solución: Reemplazar por clave primaria compuesta ("OR_ID", "FA_ID").
-- Idempotente: se puede ejecutar varias veces sin errores.

DO $$
BEGIN
  -- 1. Si la constraint de clave primaria existe con nombre FallaOR_pkey, la eliminamos
  IF EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'FallaOR_pkey' 
      AND conrelid = 'public."FallaOR"'::regclass
  ) THEN
    ALTER TABLE public."FallaOR" DROP CONSTRAINT "FallaOR_pkey";
  END IF;

  -- 2. Creamos la nueva clave primaria compuesta (OR_ID, FA_ID)
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'FallaOR_pkey' 
      AND conrelid = 'public."FallaOR"'::regclass
  ) THEN
    ALTER TABLE public."FallaOR" ADD CONSTRAINT "FallaOR_pkey" PRIMARY KEY ("OR_ID", "FA_ID");
  END IF;
END $$;

-- Índices de consulta rápida
CREATE INDEX IF NOT EXISTS idx_fallaor_or_id ON public."FallaOR"("OR_ID");
CREATE INDEX IF NOT EXISTS idx_fallaor_fa_id ON public."FallaOR"("FA_ID");
CREATE INDEX IF NOT EXISTS idx_fallaor_activo ON public."FallaOR"("FAOR_activo");

-- Migración: vincular OR con el Administrador que la levantó (ADM_LEG) y empresa (EMP_CUIT)
-- Idempotente: se puede ejecutar varias veces sin errores.

ALTER TABLE public."OR"
  ADD COLUMN IF NOT EXISTS "ADM_LEG" integer NULL,
  ADD COLUMN IF NOT EXISTS "EMP_CUIT" bigint NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'OR_ADM_LEG_fkey'
  ) THEN
    ALTER TABLE public."OR"
      ADD CONSTRAINT "OR_ADM_LEG_fkey"
      FOREIGN KEY ("ADM_LEG") REFERENCES public."Admin"("ADM_LEG")
      ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_or_adm_leg ON public."OR"("ADM_LEG");

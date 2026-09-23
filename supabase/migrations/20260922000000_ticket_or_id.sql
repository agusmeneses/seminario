-- Migración HU42/HU44: unión N tickets -> 1 OR
-- Regla de equipo: el admin selecciona 1 o varios tickets del mismo equipo para crear una OR.
-- Se agrega OR_ID nullable a Ticket para trazabilidad precisa. Si ya existe, no hace nada.

ALTER TABLE public."Ticket"
  ADD COLUMN IF NOT EXISTS "OR_ID" integer NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Ticket_OR_ID_fkey'
  ) THEN
    ALTER TABLE public."Ticket"
      ADD CONSTRAINT "Ticket_OR_ID_fkey"
      FOREIGN KEY ("OR_ID") REFERENCES public."OR"("OR_ID");
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_ticket_or ON public."Ticket"("OR_ID");
CREATE INDEX IF NOT EXISTS idx_ticket_equipo ON public."Ticket"("EQP_ID");
CREATE INDEX IF NOT EXISTS idx_ticket_estado ON public."Ticket"("TCK_estado");

-- Para probar en Supabase Dashboard > SQL Editor, ejecutar este archivo completo.
-- Luego verificar con: SELECT column_name FROM information_schema.columns WHERE table_name='Ticket';

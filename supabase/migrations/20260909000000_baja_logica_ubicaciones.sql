ALTER TABLE public."Ubicacion"
ADD COLUMN IF NOT EXISTS "UBI_fecha_baja" timestamptz;

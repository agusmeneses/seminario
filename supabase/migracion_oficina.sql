ALTER TABLE public."Ubicacion" 
ALTER COLUMN "UBI_oficina" TYPE text 
USING "UBI_oficina"::text;

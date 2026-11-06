-- Registra la limpieza que se hizo a mano en la BD para que estas estructuras
-- no vuelvan al aplicar las migraciones anteriores. En producción no cambia nada:
-- ya no existen y por eso se usa IF EXISTS.
DROP TABLE IF EXISTS public.empresas;

ALTER TABLE IF EXISTS public."Equipo"
  DROP COLUMN IF EXISTS "EQP_codigo",
  DROP COLUMN IF EXISTS "EQP_validez_garantia";

ALTER TABLE IF EXISTS public."Linea_Tarea"
  DROP COLUMN IF EXISTS "LINTAR_fecha_hr_ini_estimada",
  DROP COLUMN IF EXISTS "LINTAR_fecha_hr_fin_estimada";

ALTER TABLE IF EXISTS public."Ubicacion"
  DROP COLUMN IF EXISTS "UBI_fecha_baja";

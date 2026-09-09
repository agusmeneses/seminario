UPDATE public."Ubicacion"
SET
  "UBI_activo" = true,
  "UBI_fecha_baja" = NULL
WHERE "UBI_ID" IN (1, 7, 9);

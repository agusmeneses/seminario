-- ============================================================================
-- MIGRACIÓN: Estado "Revisión" (5) en OR y motivo de reapertura en Linea_Tarea
-- ============================================================================
-- 1. Agrega columna LINTAR_motivo_reapertura a Linea_Tarea para registrar
--    el mensaje del administrador cuando se reabren tareas desde Revisión.
-- 2. Actualiza el trigger fn_cerrar_or_al_completar_tareas para que al
--    completarse todas las tareas de una OR pase a estado 5 ("Revisión")
--    en lugar de 1 ("Cerrada"), esperando la aceptación del Administrador.
-- ============================================================================

-- 1. Columnas para el motivo de reapertura y motivo de suspensión de la línea de tarea
ALTER TABLE public."Linea_Tarea"
ADD COLUMN IF NOT EXISTS "LINTAR_motivo_reapertura" text NULL,
ADD COLUMN IF NOT EXISTS "LINTAR_motivo_suspension" text NULL;

COMMENT ON COLUMN public."Linea_Tarea"."LINTAR_motivo_reapertura" IS
'Motivo indicado por el administrador al cancelar la finalización de la OR y reabrir la tarea.';

COMMENT ON COLUMN public."Linea_Tarea"."LINTAR_motivo_suspension" IS
'Justificativo ingresado por el técnico al suspender la línea de tarea.';

-- 2. Trigger: Sincronizar OR_estado al completar, suspender o reanudar tareas
CREATE OR REPLACE FUNCTION public.fn_cerrar_or_al_completar_tareas()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_or_id bigint := NEW."OR_ID";
  v_total_activas integer;
  v_no_completadas integer;
  v_suspendidas integer;
  v_en_curso_o_pendientes integer;
  v_estado_actual integer;
BEGIN
  SELECT "OR_estado" INTO v_estado_actual
  FROM public."OR"
  WHERE "OR_ID" = v_or_id;

  SELECT
    COUNT(*),
    COUNT(*) FILTER (WHERE "LINTAR_estado" <> 3),
    COUNT(*) FILTER (WHERE "LINTAR_estado" = 2),
    COUNT(*) FILTER (WHERE "LINTAR_estado" IN (0, 1))
  INTO v_total_activas, v_no_completadas, v_suspendidas, v_en_curso_o_pendientes
  FROM public."Linea_Tarea"
  WHERE "OR_ID" = v_or_id
    AND "LINTAR_activo" = true;

  -- Si la OR está Abierta (0) o Suspendida (2)
  IF v_estado_actual IN (0, 2) THEN
    IF v_total_activas > 0 AND v_no_completadas = 0 THEN
      UPDATE public."OR"
      SET "OR_estado" = 5
      WHERE "OR_ID" = v_or_id;
    ELSIF v_total_activas > 0 AND v_suspendidas > 0 AND v_en_curso_o_pendientes = 0 AND v_estado_actual <> 2 THEN
      UPDATE public."OR"
      SET "OR_estado" = 2
      WHERE "OR_ID" = v_or_id;
    ELSIF v_estado_actual = 2 AND v_en_curso_o_pendientes > 0 THEN
      UPDATE public."OR"
      SET "OR_estado" = 0
      WHERE "OR_ID" = v_or_id;
    END IF;
  -- Si la OR estaba en Revisión (5) y alguna tarea dejó de estar completada (3), vuelve a Abierta (0)
  ELSIF v_estado_actual = 5 THEN
    IF v_no_completadas > 0 THEN
      UPDATE public."OR"
      SET "OR_estado" = 0
      WHERE "OR_ID" = v_or_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_cerrar_or_al_completar_tareas ON public."Linea_Tarea";

CREATE TRIGGER trg_cerrar_or_al_completar_tareas
AFTER UPDATE OF "LINTAR_estado", "LINTAR_activo" ON public."Linea_Tarea"
FOR EACH ROW
EXECUTE FUNCTION public.fn_cerrar_or_al_completar_tareas();

-- 3. Incluir estado 5 (Revisión) como OR activa sobre el equipo al liberar o generar preventivos
CREATE OR REPLACE FUNCTION public.fn_reprogramar_or_preventiva_al_cerrar()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_periodo integer;
  v_plan_activo boolean;
  v_fecha_cierre date;
  v_proxima date;
BEGIN
  IF NEW."OR_estado" IN (1, 3) AND (OLD."OR_estado" IS DISTINCT FROM NEW."OR_estado") THEN
    IF NOT EXISTS (
      SELECT 1 FROM public."OR"
      WHERE "EQUIPO_ID" = NEW."EQUIPO_ID"
        AND "OR_ID" <> NEW."OR_ID"
        AND "OR_activo" = true
        AND "OR_estado" IN (0, 2, 4, 5)
    ) THEN
      UPDATE public."Equipo"
      SET "EQP_estado" = 0
      WHERE "EQP_ID" = NEW."EQUIPO_ID"
        AND "EQP_estado" = 1;
    END IF;
  END IF;

  IF NEW."PLMNTPR_ID" IS NOT NULL AND NEW."OR_estado" = 1 AND (OLD."OR_estado" IS DISTINCT FROM 1) THEN
    SELECT "PLMNTPR_periodo", "PLMNTPR_activo" INTO v_periodo, v_plan_activo
    FROM public."PlanMantPrev"
    WHERE "PLMNTPR_ID" = NEW."PLMNTPR_ID";

    IF v_plan_activo = true AND v_periodo IS NOT NULL AND v_periodo > 0 THEN
      v_fecha_cierre := COALESCE(NEW."OR_fecha_fin"::date, (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date);
      v_proxima := public.calcular_proxima_fecha_flotante(v_fecha_cierre, v_periodo);

      INSERT INTO public."Historial_Mantenimiento_Preventivo" (
        "PLMNTPR_ID",
        "EQP_ID",
        "HMP_fecha_hora",
        "HMP_proxima_fecha",
        "HMP_activo"
      )
      VALUES (
        NEW."PLMNTPR_ID",
        NEW."EQUIPO_ID",
        v_fecha_cierre,
        v_proxima,
        true
      )
      ON CONFLICT ("PLMNTPR_ID", "EQP_ID")
      DO UPDATE SET
        "HMP_fecha_hora" = v_fecha_cierre,
        "HMP_proxima_fecha" = v_proxima,
        "HMP_activo" = true;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

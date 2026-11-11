-- ==============================================================================
-- Migración: 20261111000000_or_preventiva_no_bloqueada_por_correctiva.sql
-- Regla de negocio: Un equipo solo puede tener una OR correctiva activa a la vez.
-- Las ORs preventivas no se bloquean por la presencia de ORs correctivas ni viceversa.
-- Un equipo solo no debe recibir una nueva OR preventiva si ya tiene una OR abierta
-- DEL MISMO PLAN PREVENTIVO.
-- ==============================================================================

-- 1. Actualizar fn_inicializar_plan_preventivo
CREATE OR REPLACE FUNCTION public.fn_inicializar_plan_preventivo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_plan record;
  v_equipo record;
  v_hoy date := (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date;
  v_ya_inicializado boolean;
  v_tiene_or_abierta boolean;
BEGIN
  FOR v_plan IN
    SELECT DISTINCT p."PLMNTPR_ID", p."TEQ_ID"
    FROM filas_nuevas fn
    JOIN public."PlanMantPrev" p ON p."PLMNTPR_ID" = fn."PLNMNTPR_ID"
    WHERE p."PLMNTPR_activo" = true
  LOOP
    SELECT EXISTS (
      SELECT 1 FROM public."Historial_Mantenimiento_Preventivo" WHERE "PLMNTPR_ID" = v_plan."PLMNTPR_ID"
    ) INTO v_ya_inicializado;

    IF NOT v_ya_inicializado THEN
      FOR v_equipo IN
        SELECT "EQP_ID", "EQP_estado", "EQP_fecha_compra"
        FROM public."Equipo"
        WHERE "TEQ_ID" = v_plan."TEQ_ID"
          AND "EQP_activo" = true
      LOOP
        -- Solo verifica si el equipo ya tiene una OR abierta de ESTE MISMO plan preventivo
        SELECT EXISTS (
          SELECT 1 FROM public."OR" o
          WHERE o."EQUIPO_ID" = v_equipo."EQP_ID"
            AND o."PLMNTPR_ID" = v_plan."PLMNTPR_ID"
            AND o."OR_estado" IN (0, 2, 4, 5)
        ) INTO v_tiene_or_abierta;

        -- Un equipo funcional (0) o en mantenimiento por otra orden (1) puede recibir la OR del plan.
        -- Solo se excluyen equipos fuera de servicio (2) o de baja (3), o que ya tengan OR abierta de este plan.
        IF COALESCE(v_equipo."EQP_estado", 0) NOT IN (2, 3) AND NOT v_tiene_or_abierta THEN
          PERFORM public.crear_or_preventiva_individual(v_plan."PLMNTPR_ID", v_equipo."EQP_ID", v_hoy);
        ELSE
          INSERT INTO public."Historial_Mantenimiento_Preventivo" (
            "PLMNTPR_ID",
            "EQP_ID",
            "HMP_fecha_hora",
            "HMP_proxima_fecha",
            "HMP_activo"
          )
          VALUES (
            v_plan."PLMNTPR_ID",
            v_equipo."EQP_ID",
            v_equipo."EQP_fecha_compra",
            NULL,
            true
          )
          ON CONFLICT ("PLMNTPR_ID", "EQP_ID")
          DO UPDATE SET "HMP_proxima_fecha" = NULL, "HMP_activo" = true;
        END IF;
      END LOOP;
    END IF;
  END LOOP;

  RETURN NULL;
END;
$$;

-- 2. Actualizar generar_ors_planes_preventivos_diario
CREATE OR REPLACE FUNCTION public.generar_ors_planes_preventivos_diario()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_hoy date := (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date;
  v_reg record;
  v_creadas integer := 0;
  v_nueva_or bigint;
BEGIN
  FOR v_reg IN
    SELECT h."PLMNTPR_ID", h."EQP_ID", h."HMP_proxima_fecha"
    FROM public."Historial_Mantenimiento_Preventivo" h
    JOIN public."PlanMantPrev" p ON p."PLMNTPR_ID" = h."PLMNTPR_ID"
    JOIN public."Equipo" e ON e."EQP_ID" = h."EQP_ID"
    WHERE h."HMP_activo" = true
      AND h."HMP_proxima_fecha" IS NOT NULL
      AND h."HMP_proxima_fecha" <= v_hoy
      AND p."PLMNTPR_activo" = true
      AND e."EQP_activo" = true
      AND COALESCE(e."EQP_estado", 0) NOT IN (2, 3)
      AND NOT EXISTS (
        SELECT 1 FROM public."OR" o
        WHERE o."EQUIPO_ID" = h."EQP_ID"
          AND o."PLMNTPR_ID" = h."PLMNTPR_ID"
          AND o."OR_estado" IN (0, 2, 4, 5)
      )
  LOOP
    v_nueva_or := public.crear_or_preventiva_individual(v_reg."PLMNTPR_ID", v_reg."EQP_ID", v_reg."HMP_proxima_fecha");
    IF v_nueva_or IS NOT NULL THEN
      v_creadas := v_creadas + 1;
    END IF;
  END LOOP;

  RETURN v_creadas;
END;
$$;

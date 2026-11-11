-- ==============================================================================
-- Migración: 20261111000000_or_preventiva_no_bloqueada_por_correctiva.sql
-- 1. Regla de negocio: Un equipo solo puede tener una OR correctiva activa a la vez.
--    Las ORs preventivas no se bloquean por la presencia de ORs correctivas ni viceversa.
--    Un equipo solo omite una nueva OR preventiva si ya tiene una OR abierta
--    DEL MISMO PLAN PREVENTIVO.
-- 2. Al inicializar un plan preventivo nuevo, se evalúa fecha_compra + periodicidad
--    para cada equipo:
--    - Si fecha_compra + periodicidad <= hoy: se crea la OR inmediatamente hoy.
--    - Si fecha_compra + periodicidad > hoy: se agenda en HMP_proxima_fecha para
--      que se cree recién cuando se cumpla dicho período.
-- ==============================================================================

-- 1. Actualizar crear_or_preventiva_individual (limpiando HMP_proxima_fecha al abrir OR)
CREATE OR REPLACE FUNCTION public.crear_or_preventiva_individual(
  p_plan_id bigint,
  p_equipo_id bigint,
  p_fecha_programada date DEFAULT NULL::date
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_plan record;
  v_tarea record;
  v_or_id bigint;
  v_num_linea integer := 0;
  v_emp_cuit numeric;
  v_emp_cuit_linea numeric;
  v_hoy date := (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date;
  v_tiene_asignacion boolean;
BEGIN
  SELECT "PLMNTPR_ID", "PLMNTPR_descripcion", "ADM_LEG"
  INTO v_plan
  FROM public."PlanMantPrev"
  WHERE "PLMNTPR_ID" = p_plan_id;

  IF NOT FOUND THEN
    RAISE WARNING 'Plan % no encontrado.', p_plan_id;
    RETURN NULL;
  END IF;

  v_emp_cuit := NULL;
  IF v_plan."ADM_LEG" IS NOT NULL THEN
    SELECT "EMP_CUIT" INTO v_emp_cuit FROM public."Admin" WHERE "ADM_LEG" = v_plan."ADM_LEG";
  END IF;
  IF v_emp_cuit IS NULL THEN
    v_emp_cuit := 20429945284;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public."Tareas_Generica_Plan"
    WHERE "PLNMNTPR_ID" = p_plan_id
      AND "TARGENPLAN_activo" = true
      AND ("TEC_LEG" IS NOT NULL OR "EMPEX_CUIT" IS NOT NULL)
  ) INTO v_tiene_asignacion;

  INSERT INTO public."OR" (
    "EQUIPO_ID",
    "OR_descripcion",
    "OR_prioridad",
    "OR_estado",
    "OR_fecha_alta",
    "OR_fecha_fin",
    "PLMNTPR_ID",
    "ADM_LEG",
    "EMP_CUIT",
    "OR_fecha_programada"
  ) VALUES (
    p_equipo_id,
    v_plan."PLMNTPR_descripcion",
    0,
    CASE WHEN v_tiene_asignacion THEN 0 ELSE 4 END,
    now(),
    NULL,
    p_plan_id,
    v_plan."ADM_LEG",
    v_emp_cuit,
    COALESCE(p_fecha_programada, v_hoy)
  )
  RETURNING "OR_ID" INTO v_or_id;

  FOR v_tarea IN
    SELECT "TAR_ID", "TEC_LEG", "EMPEX_CUIT"
    FROM public."Tareas_Generica_Plan"
    WHERE "PLNMNTPR_ID" = p_plan_id
      AND "TARGENPLAN_activo" = true
    ORDER BY "TARGENPLAN_ID"
  LOOP
    v_num_linea := v_num_linea + 1;

    v_emp_cuit_linea := NULL;
    IF v_tarea."TEC_LEG" IS NOT NULL THEN
      SELECT "EMP_CUIT" INTO v_emp_cuit_linea FROM public."Tecnico" WHERE "TEC_LEG" = v_tarea."TEC_LEG";
    END IF;
    IF v_emp_cuit_linea IS NULL THEN
      v_emp_cuit_linea := v_emp_cuit;
    END IF;

    INSERT INTO public."Linea_Tarea" (
      "OR_ID",
      "LINTAR_NRO",
      "TAR_ID",
      "TEC_LEG",
      "EMPEX_CUIT",
      "LINTAR_fecha_hr_ini_real",
      "LINTAR_fecha_hr_fin_real",
      "LINTAR_estado",
      "EMP_CUIT",
      "LINTAR_activo"
    )
    OVERRIDING SYSTEM VALUE
    SELECT
      v_or_id,
      (clock_timestamp() + (v_num_linea * INTERVAL '1 millisecond')),
      v_tarea."TAR_ID",
      v_tarea."TEC_LEG",
      v_tarea."EMPEX_CUIT",
      NULL,
      NULL,
      0,
      v_emp_cuit_linea,
      true;
  END LOOP;

  -- Al generarse la OR, la próxima fecha programada queda en NULL (OR activa en curso)
  INSERT INTO public."Historial_Mantenimiento_Preventivo" ("PLMNTPR_ID", "EQP_ID", "HMP_proxima_fecha", "HMP_activo")
  VALUES (p_plan_id, p_equipo_id, NULL, true)
  ON CONFLICT ("PLMNTPR_ID", "EQP_ID")
  DO UPDATE SET "HMP_proxima_fecha" = NULL, "HMP_activo" = true;

  RETURN v_or_id;
END;
$function$;

-- 2. Actualizar fn_inicializar_plan_preventivo evaluando fecha_compra + periodicidad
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
  v_fecha_base date;
  v_proxima date;
BEGIN
  FOR v_plan IN
    SELECT DISTINCT p."PLMNTPR_ID", p."TEQ_ID", p."PLMNTPR_periodo"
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
        v_fecha_base := COALESCE(v_equipo."EQP_fecha_compra", v_hoy);
        v_proxima := public.calcular_proxima_fecha_flotante(v_fecha_base, COALESCE(v_plan."PLMNTPR_periodo", 1));

        -- Solo verifica si el equipo ya tiene una OR abierta de ESTE MISMO plan preventivo
        SELECT EXISTS (
          SELECT 1 FROM public."OR" o
          WHERE o."EQUIPO_ID" = v_equipo."EQP_ID"
            AND o."PLMNTPR_ID" = v_plan."PLMNTPR_ID"
            AND o."OR_estado" IN (0, 2, 4, 5)
        ) INTO v_tiene_or_abierta;

        -- Un equipo funcional (0) o en mantenimiento por otra orden (1) puede ser incluido en el plan.
        -- Solo se excluyen equipos fuera de servicio (2) o de baja (3), o que ya tengan OR abierta de este plan.
        IF COALESCE(v_equipo."EQP_estado", 0) NOT IN (2, 3) AND NOT v_tiene_or_abierta THEN
          -- Si la periodicidad desde la compra ya se cumplió (v_proxima <= v_hoy), se genera la OR ahora.
          -- Si todavía no se cumplió (v_proxima > v_hoy), se agenda para esa fecha futura.
          IF v_proxima <= v_hoy THEN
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
              v_fecha_base,
              v_proxima,
              true
            )
            ON CONFLICT ("PLMNTPR_ID", "EQP_ID")
            DO UPDATE SET
              "HMP_fecha_hora" = v_fecha_base,
              "HMP_proxima_fecha" = v_proxima,
              "HMP_activo" = true;
          END IF;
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
            v_fecha_base,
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

-- 3. Actualizar fn_agendar_preventivo_nuevo_equipo evitando duplicar si ya tiene OR abierta del plan
CREATE OR REPLACE FUNCTION public.fn_agendar_preventivo_nuevo_equipo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_plan record;
  v_hoy date := (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date;
  v_fecha_base date;
  v_proxima date;
  v_tiene_or_abierta boolean;
BEGIN
  IF NEW."EQP_activo" = true AND NEW."TEQ_ID" IS NOT NULL THEN
    FOR v_plan IN
      SELECT "PLMNTPR_ID", "PLMNTPR_periodo"
      FROM public."PlanMantPrev"
      WHERE "TEQ_ID" = NEW."TEQ_ID"
        AND "PLMNTPR_activo" = true
        AND "PLMNTPR_periodo" > 0
    LOOP
      SELECT EXISTS (
        SELECT 1 FROM public."OR" o
        WHERE o."EQUIPO_ID" = NEW."EQP_ID"
          AND o."PLMNTPR_ID" = v_plan."PLMNTPR_ID"
          AND o."OR_estado" IN (0, 2, 4, 5)
      ) INTO v_tiene_or_abierta;

      IF NOT v_tiene_or_abierta THEN
        v_fecha_base := COALESCE(NEW."EQP_fecha_compra", v_hoy);
        v_proxima := public.calcular_proxima_fecha_flotante(v_fecha_base, v_plan."PLMNTPR_periodo");

        IF v_proxima <= v_hoy AND COALESCE(NEW."EQP_estado", 0) NOT IN (2, 3) THEN
          PERFORM public.crear_or_preventiva_individual(v_plan."PLMNTPR_ID", NEW."EQP_ID", v_hoy);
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
            NEW."EQP_ID",
            v_fecha_base,
            CASE WHEN COALESCE(NEW."EQP_estado", 0) NOT IN (2, 3) THEN v_proxima ELSE NULL END,
            true
          )
          ON CONFLICT ("PLMNTPR_ID", "EQP_ID")
          DO UPDATE SET
            "HMP_fecha_hora" = v_fecha_base,
            "HMP_proxima_fecha" = CASE WHEN COALESCE(NEW."EQP_estado", 0) NOT IN (2, 3) THEN v_proxima ELSE NULL END,
            "HMP_activo" = true;
        END IF;
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

-- 4. Actualizar generar_ors_planes_preventivos_diario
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

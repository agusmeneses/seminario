-- Migración: Separar fecha de finalización (HMP_fecha_hora) y próxima fecha programada (HMP_proxima_fecha)
-- en public."Historial_Mantenimiento_Preventivo"
--
-- Semántica:
--   HMP_fecha_hora    -> Fecha y hora en que se realizó/finalizó el mantenimiento (o fecha de compra/base).
--   HMP_proxima_fecha -> Próxima fecha calculada para la siguiente intervención preventiva flotante.

BEGIN;

-- 1. Agregar la columna HMP_proxima_fecha si no existe
ALTER TABLE public."Historial_Mantenimiento_Preventivo"
  ADD COLUMN IF NOT EXISTS "HMP_proxima_fecha" date NULL;

-- 2. Migrar fechas futuras existentes a HMP_proxima_fecha
-- Si HMP_fecha_hora tenía una fecha futura (ej. 2026-11-12), se mueve a HMP_proxima_fecha
UPDATE public."Historial_Mantenimiento_Preventivo"
SET "HMP_proxima_fecha" = "HMP_fecha_hora"
WHERE "HMP_fecha_hora" IS NOT NULL
  AND ("HMP_proxima_fecha" IS NULL OR "HMP_proxima_fecha" <> "HMP_fecha_hora");

-- 3. Asentar en HMP_fecha_hora la fecha real de la última OR cerrada o la fecha de compra del equipo
UPDATE public."Historial_Mantenimiento_Preventivo" h
SET "HMP_fecha_hora" = ult_or."OR_fecha_fin"::date
FROM (
  SELECT "PLMNTPR_ID", "EQUIPO_ID", MAX("OR_fecha_fin") AS "OR_fecha_fin"
  FROM public."OR"
  WHERE "OR_estado" = 1 AND "OR_fecha_fin" IS NOT NULL
  GROUP BY "PLMNTPR_ID", "EQUIPO_ID"
) ult_or
WHERE h."PLMNTPR_ID" = ult_or."PLMNTPR_ID"
  AND h."EQP_ID" = ult_or."EQUIPO_ID";

-- Para equipos sin OR cerrada previa, asentar su fecha de compra en HMP_fecha_hora como hito base
UPDATE public."Historial_Mantenimiento_Preventivo" h
SET "HMP_fecha_hora" = e."EQP_fecha_compra"
FROM public."Equipo" e
WHERE h."EQP_ID" = e."EQP_ID"
  AND (h."HMP_fecha_hora" IS NULL OR h."HMP_fecha_hora" = h."HMP_proxima_fecha")
  AND e."EQP_fecha_compra" IS NOT NULL;

-- 4. Índice para agilizar la búsqueda de mantenimientos programados
CREATE INDEX IF NOT EXISTS idx_hmp_proxima_fecha
  ON public."Historial_Mantenimiento_Preventivo"("HMP_proxima_fecha")
  WHERE "HMP_proxima_fecha" IS NOT NULL AND "HMP_activo" = true;

-- ============================================================================
-- 5. ACTUALIZAR FUNCIONES Y TRIGGERS
-- ============================================================================

-- 5.1 Crear una OR preventiva individual e instanciar sus tareas
CREATE OR REPLACE FUNCTION public.crear_or_preventiva_individual(
  p_plan_id bigint,
  p_equipo_id bigint,
  p_fecha_programada date DEFAULT NULL
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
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
    "OR_activo",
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
    true,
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
      "LINTAR_fecha_hr_ini_estimada",
      "LINTAR_fecha_hr_fin_estimada",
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
      NULL,
      NULL,
      0,
      v_emp_cuit_linea,
      true;
  END LOOP;

  -- Al generarse la OR en curso, la próxima fecha queda en NULL
  INSERT INTO public."Historial_Mantenimiento_Preventivo" ("PLMNTPR_ID", "EQP_ID", "HMP_proxima_fecha", "HMP_activo")
  VALUES (p_plan_id, p_equipo_id, NULL, true)
  ON CONFLICT ("PLMNTPR_ID", "EQP_ID")
  DO UPDATE SET "HMP_proxima_fecha" = NULL, "HMP_activo" = true;

  RETURN v_or_id;
END;
$$;

-- 5.2 Al crear tareas en un plan -> generar ORs hoy para los equipos funcionales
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
        SELECT EXISTS (
          SELECT 1 FROM public."OR" o
          WHERE o."EQUIPO_ID" = v_equipo."EQP_ID"
            AND o."OR_activo" = true
            AND o."OR_estado" IN (0, 2, 4)
        ) INTO v_tiene_or_abierta;

        IF COALESCE(v_equipo."EQP_estado", 0) = 0 AND NOT v_tiene_or_abierta THEN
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

-- 5.3 Equipo nuevo -> programar su 1.ª OR para fecha_compra + período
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
BEGIN
  IF NEW."EQP_activo" = true AND NEW."TEQ_ID" IS NOT NULL THEN
    FOR v_plan IN
      SELECT "PLMNTPR_ID", "PLMNTPR_periodo"
      FROM public."PlanMantPrev"
      WHERE "TEQ_ID" = NEW."TEQ_ID"
        AND "PLMNTPR_activo" = true
        AND "PLMNTPR_periodo" > 0
    LOOP
      v_fecha_base := COALESCE(NEW."EQP_fecha_compra", v_hoy);
      v_proxima := public.calcular_proxima_fecha_flotante(v_fecha_base, v_plan."PLMNTPR_periodo");

      IF v_proxima <= v_hoy THEN
        PERFORM public.crear_or_preventiva_individual(v_plan."PLMNTPR_ID", NEW."EQP_ID", v_hoy);
      ELSE
        -- HMP_fecha_hora guarda la fecha base/compra, HMP_proxima_fecha guarda la próxima programada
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
          v_proxima,
          true
        )
        ON CONFLICT ("PLMNTPR_ID", "EQP_ID")
        DO UPDATE SET
          "HMP_fecha_hora" = v_fecha_base,
          "HMP_proxima_fecha" = v_proxima,
          "HMP_activo" = true;
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

-- 5.4 Al cerrar una OR preventiva -> guardar fecha_cierre en HMP_fecha_hora y próxima fecha en HMP_proxima_fecha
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
        AND "OR_estado" IN (0, 2, 4)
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

      -- Se asienta la fecha de finalización en HMP_fecha_hora y la próxima fecha en HMP_proxima_fecha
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

-- 5.5 Al inhabilitar un plan -> cancelar ORs no iniciadas y limpiar la próxima fecha futura
CREATE OR REPLACE FUNCTION public.fn_inhabilitar_plan_preventivo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW."PLMNTPR_activo" = false AND (OLD."PLMNTPR_activo" IS DISTINCT FROM false) THEN
    UPDATE public."OR" o
    SET "OR_estado" = 3,
        "OR_fecha_fin" = now()
    WHERE o."PLMNTPR_ID" = NEW."PLMNTPR_ID"
      AND o."OR_estado" IN (0, 4)
      AND NOT EXISTS (
        SELECT 1 FROM public."Linea_Tarea" lt
        WHERE lt."OR_ID" = o."OR_ID"
          AND lt."LINTAR_activo" = true
          AND lt."LINTAR_estado" IN (1, 3)
      );

    UPDATE public."Linea_Tarea" lt
    SET "LINTAR_estado" = 2
    FROM public."OR" o
    WHERE lt."OR_ID" = o."OR_ID"
      AND o."PLMNTPR_ID" = NEW."PLMNTPR_ID"
      AND o."OR_estado" = 3
      AND lt."LINTAR_activo" = true
      AND lt."LINTAR_estado" = 0;

    -- Limpiar la próxima fecha futura y marcar como inactivo, conservando HMP_fecha_hora como historial
    UPDATE public."Historial_Mantenimiento_Preventivo"
    SET "HMP_proxima_fecha" = NULL,
        "HMP_activo" = false
    WHERE "PLMNTPR_ID" = NEW."PLMNTPR_ID";
  END IF;

  RETURN NEW;
END;
$$;

-- 5.6 Cron diario: generar ORs programadas cuya próxima fecha llegó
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
      AND COALESCE(e."EQP_estado", 0) = 0
      AND NOT EXISTS (
        SELECT 1 FROM public."OR" o
        WHERE o."EQUIPO_ID" = h."EQP_ID"
          AND o."OR_activo" = true
          AND o."OR_estado" IN (0, 2, 4)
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

COMMIT;

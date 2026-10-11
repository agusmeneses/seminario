-- Migración: Lógica de Mantenimiento Preventivo Flotante (HU-53)
-- 1. Tabla de cronograma por equipo y plan
-- 2. Tareas de plan con asignación opcional (técnico/empresa nullable)
-- 3. Generación inmediata de ORs al crear el plan para todos los equipos existentes
-- 4. Generación escalonada para equipos nuevos según su fecha de compra
-- 5. Reprogramación automática al completar/cerrar una OR (fecha_fin + período)
-- 6. Cron diario para crear ORs cuando llega la fecha programada

-- ============================================================================
-- 1. TABLA DE CRONOGRAMA: Equipo_Plan_Prev
-- ============================================================================
CREATE TABLE IF NOT EXISTS public."Equipo_Plan_Prev" (
  "PLMNTPR_ID" bigint NOT NULL REFERENCES public."PlanMantPrev"("PLMNTPR_ID") ON DELETE CASCADE,
  "EQP_ID" bigint NOT NULL REFERENCES public."Equipo"("EQP_ID") ON DELETE CASCADE,
  "EQPLAN_proxima_fecha" date NULL, -- NULL indica que la OR ya está generada y en curso
  "EQPLAN_actualizado_el" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("PLMNTPR_ID", "EQP_ID")
);

CREATE INDEX IF NOT EXISTS idx_eqplan_proxima_fecha 
  ON public."Equipo_Plan_Prev"("EQPLAN_proxima_fecha") 
  WHERE "EQPLAN_proxima_fecha" IS NOT NULL;

-- Permitir que las columnas de asignación sean NULL si no lo eran
ALTER TABLE public."Tareas_Generica_Plan"
  ALTER COLUMN "TEC_LEG" DROP NOT NULL,
  ALTER COLUMN "EMPEX_CUIT" DROP NOT NULL;

ALTER TABLE public."Linea_Tarea"
  ALTER COLUMN "TEC_LEG" DROP NOT NULL,
  ALTER COLUMN "EMPEX_CUIT" DROP NOT NULL;

-- ============================================================================
-- 2. FUNCIÓN: Calcular próximo hito futuro a partir de fecha_compra y período
-- ============================================================================
CREATE OR REPLACE FUNCTION public.calcular_proximo_hito_compra(
  p_fecha_compra date,
  p_periodo integer,
  p_desde date
)
RETURNS date
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_fecha_base date := COALESCE(p_fecha_compra, p_desde);
  v_dif_meses integer;
  v_k integer;
  v_mes_objetivo date;
  v_ultimo_dia integer;
  v_candidato date;
BEGIN
  IF p_periodo IS NULL OR p_periodo <= 0 THEN
    RETURN p_desde;
  END IF;

  -- Si la fecha base es hoy o futura, el primer hito es fecha_base + periodo
  IF v_fecha_base >= p_desde THEN
    v_mes_objetivo := (date_trunc('month', v_fecha_base)::date + make_interval(months => p_periodo))::date;
    v_ultimo_dia := EXTRACT(DAY FROM (v_mes_objetivo + INTERVAL '1 month - 1 day'))::integer;
    RETURN make_date(
      EXTRACT(YEAR FROM v_mes_objetivo)::integer,
      EXTRACT(MONTH FROM v_mes_objetivo)::integer,
      LEAST(EXTRACT(DAY FROM v_fecha_base)::integer, v_ultimo_dia)
    );
  END IF;

  -- Para fechas pasadas, calculamos cuántos ciclos completos ya pasaron
  v_dif_meses := (EXTRACT(YEAR FROM p_desde)::integer - EXTRACT(YEAR FROM v_fecha_base)::integer) * 12
                 + EXTRACT(MONTH FROM p_desde)::integer - EXTRACT(MONTH FROM v_fecha_base)::integer;

  v_k := GREATEST(1, CEIL(v_dif_meses::numeric / p_periodo::numeric)::integer);

  LOOP
    v_mes_objetivo := (date_trunc('month', v_fecha_base)::date + make_interval(months => v_k * p_periodo))::date;
    v_ultimo_dia := EXTRACT(DAY FROM (v_mes_objetivo + INTERVAL '1 month - 1 day'))::integer;
    v_candidato := make_date(
      EXTRACT(YEAR FROM v_mes_objetivo)::integer,
      EXTRACT(MONTH FROM v_mes_objetivo)::integer,
      LEAST(EXTRACT(DAY FROM v_fecha_base)::integer, v_ultimo_dia)
    );

    IF v_candidato >= p_desde THEN
      RETURN v_candidato;
    END IF;

    v_k := v_k + 1;
  END LOOP;
END;
$$;

-- ============================================================================
-- 3. FUNCIÓN AUXILIAR: Generar una OR preventiva individual para un equipo y plan
-- ============================================================================
CREATE OR REPLACE FUNCTION public.crear_or_preventiva_individual(
  p_plan_id bigint,
  p_equipo_id bigint,
  p_fecha_programada date
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_plan record;
  v_or_id bigint;
  v_tarea record;
  v_num_linea integer := 0;
  v_emp_cuit bigint;
BEGIN
  -- Verificar si ya existe una OR preventiva activa para este equipo y plan
  IF EXISTS (
    SELECT 1 FROM public."OR"
    WHERE "PLMNTPR_ID" = p_plan_id
      AND "EQUIPO_ID" = p_equipo_id
      AND "OR_activo" = true
      AND "OR_estado" IN (0, 2) -- 0: Abierta, 2: Suspendida
  ) THEN
    RETURN NULL;
  END IF;

  SELECT p."PLMNTPR_ID", p."PLMNTPR_descripcion", p."ADM_LEG", a."EMP_CUIT"
  INTO v_plan
  FROM public."PlanMantPrev" p
  LEFT JOIN public."Admin" a ON a."ADM_LEG" = p."ADM_LEG"
  WHERE p."PLMNTPR_ID" = p_plan_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  -- Crear la cabecera de la OR
  INSERT INTO public."OR" (
    "PLMNTPR_ID",
    "EQUIPO_ID",
    "ADM_LEG",
    "EMP_CUIT",
    "OR_descripcion",
    "OR_estado",
    "OR_prioridad",
    "OR_fecha_alta",
    "OR_fecha_fin",
    "OR_activo",
    "OR_fecha_programada"
  ) VALUES (
    v_plan."PLMNTPR_ID",
    p_equipo_id,
    v_plan."ADM_LEG",
    v_plan."EMP_CUIT",
    v_plan."PLMNTPR_descripcion",
    0, -- Abierta
    1, -- Media
    now(),
    NULL,
    true,
    p_fecha_programada
  )
  RETURNING "OR_ID" INTO v_or_id;

  -- Copiar las tareas del plan a Linea_Tarea
  FOR v_tarea IN
    SELECT "TAR_ID", "TEC_LEG", "EMPEX_CUIT"
    FROM public."Tareas_Generica_Plan"
    WHERE "PLNMNTPR_ID" = p_plan_id
      AND "TARGENPLAN_activo" = true
    ORDER BY "TARGENPLAN_ID"
  LOOP
    v_num_linea := v_num_linea + 1;

    -- Obtener CUIT de empresa del técnico si lo tuviera, sino de la empresa administradora
    v_emp_cuit := NULL;
    IF v_tarea."TEC_LEG" IS NOT NULL THEN
      SELECT "EMP_CUIT" INTO v_emp_cuit FROM public."Tecnico" WHERE "TEC_LEG" = v_tarea."TEC_LEG";
    END IF;
    IF v_emp_cuit IS NULL THEN
      v_emp_cuit := COALESCE(v_plan."EMP_CUIT", 20429945284);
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
      to_char((clock_timestamp() AT TIME ZONE 'UTC') + (v_num_linea * INTERVAL '1 millisecond'), 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      v_tarea."TAR_ID",
      v_tarea."TEC_LEG",
      v_tarea."EMPEX_CUIT",
      NULL,
      NULL,
      NULL,
      NULL,
      0, -- Pendiente
      v_emp_cuit,
      true;
  END LOOP;

  -- Al generar la OR, el cronograma queda en NULL (OR en curso)
  INSERT INTO public."Equipo_Plan_Prev" ("PLMNTPR_ID", "EQP_ID", "EQPLAN_proxima_fecha", "EQPLAN_actualizado_el")
  VALUES (p_plan_id, p_equipo_id, NULL, now())
  ON CONFLICT ("PLMNTPR_ID", "EQP_ID")
  DO UPDATE SET "EQPLAN_proxima_fecha" = NULL, "EQPLAN_actualizado_el" = now();

  RETURN v_or_id;
END;
$$;

-- ============================================================================
-- 4. TRIGGER: Al crear o insertar tareas en el plan -> generar ORs hoy para todos los equipos existentes
-- ============================================================================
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
BEGIN
  -- Se ejecuta por statement para cada plan presente en las filas insertadas
  FOR v_plan IN
    SELECT DISTINCT p."PLMNTPR_ID", p."TEQ_ID"
    FROM filas_nuevas fn
    JOIN public."PlanMantPrev" p ON p."PLMNTPR_ID" = fn."PLNMNTPR_ID"
    WHERE p."PLMNTPR_activo" = true
  LOOP
    -- Si el plan ya tiene registros en Equipo_Plan_Prev, no duplicar (ej: al editar tareas)
    SELECT EXISTS (
      SELECT 1 FROM public."Equipo_Plan_Prev" WHERE "PLMNTPR_ID" = v_plan."PLMNTPR_ID"
    ) INTO v_ya_inicializado;

    IF NOT v_ya_inicializado THEN
      -- Para cada equipo activo del tipo de equipo, generar su OR hoy
      FOR v_equipo IN
        SELECT "EQP_ID"
        FROM public."Equipo"
        WHERE "TEQ_ID" = v_plan."TEQ_ID"
          AND "EQP_activo" = true
      LOOP
        PERFORM public.crear_or_preventiva_individual(v_plan."PLMNTPR_ID", v_equipo."EQP_ID", v_hoy);
      END LOOP;
    END IF;
  END LOOP;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_generar_or_plan_al_cargar_tareas ON public."Tareas_Generica_Plan";
DROP TRIGGER IF EXISTS trg_inicializar_plan_preventivo ON public."Tareas_Generica_Plan";

CREATE TRIGGER trg_inicializar_plan_preventivo
AFTER INSERT ON public."Tareas_Generica_Plan"
REFERENCING NEW TABLE AS filas_nuevas
FOR EACH STATEMENT
EXECUTE FUNCTION public.fn_inicializar_plan_preventivo();

-- ============================================================================
-- 5. TRIGGER: Al dar de alta un Equipo nuevo -> agendar o generar su OR según fecha_compra
-- ============================================================================
CREATE OR REPLACE FUNCTION public.fn_agendar_preventivo_nuevo_equipo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_plan record;
  v_hoy date := (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date;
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
      v_proxima := public.calcular_proximo_hito_compra(NEW."EQP_fecha_compra", v_plan."PLMNTPR_periodo", v_hoy);

      IF v_proxima <= v_hoy THEN
        -- Si el próximo hito cae hoy, se genera de una vez la OR
        PERFORM public.crear_or_preventiva_individual(v_plan."PLMNTPR_ID", NEW."EQP_ID", v_hoy);
      ELSE
        -- Si cae en el futuro, se agenda en el cronograma
        INSERT INTO public."Equipo_Plan_Prev" ("PLMNTPR_ID", "EQP_ID", "EQPLAN_proxima_fecha", "EQPLAN_actualizado_el")
        VALUES (v_plan."PLMNTPR_ID", NEW."EQP_ID", v_proxima, now())
        ON CONFLICT ("PLMNTPR_ID", "EQP_ID")
        DO UPDATE SET "EQPLAN_proxima_fecha" = v_proxima, "EQPLAN_actualizado_el" = now();
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_agendar_preventivo_nuevo_equipo ON public."Equipo";

CREATE TRIGGER trg_agendar_preventivo_nuevo_equipo
AFTER INSERT OR UPDATE OF "TEQ_ID", "EQP_activo", "EQP_fecha_compra" ON public."Equipo"
FOR EACH ROW
EXECUTE FUNCTION public.fn_agendar_preventivo_nuevo_equipo();

-- ============================================================================
-- 6. TRIGGER: Al cerrar una OR preventiva -> calcular y agendar fecha_fin + período
-- ============================================================================
CREATE OR REPLACE FUNCTION public.fn_reprogramar_or_preventiva_al_cerrar()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_periodo integer;
  v_fecha_cierre date;
  v_mes_objetivo date;
  v_ultimo_dia integer;
  v_proxima date;
BEGIN
  -- Solo aplica si es una OR de plan preventivo que pasa a estado Cerrada (1)
  IF NEW."PLMNTPR_ID" IS NOT NULL AND NEW."OR_estado" = 1 AND (OLD."OR_estado" IS DISTINCT FROM 1) THEN
    SELECT "PLMNTPR_periodo" INTO v_periodo
    FROM public."PlanMantPrev"
    WHERE "PLMNTPR_ID" = NEW."PLMNTPR_ID";

    IF v_periodo IS NOT NULL AND v_periodo > 0 THEN
      v_fecha_cierre := COALESCE(NEW."OR_fecha_fin"::date, (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date);
      
      -- Sumar período en meses ajustando fin de mes
      v_mes_objetivo := (date_trunc('month', v_fecha_cierre)::date + make_interval(months => v_periodo))::date;
      v_ultimo_dia := EXTRACT(DAY FROM (v_mes_objetivo + INTERVAL '1 month - 1 day'))::integer;
      v_proxima := make_date(
        EXTRACT(YEAR FROM v_mes_objetivo)::integer,
        EXTRACT(MONTH FROM v_mes_objetivo)::integer,
        LEAST(EXTRACT(DAY FROM v_fecha_cierre)::integer, v_ultimo_dia)
      );

      INSERT INTO public."Equipo_Plan_Prev" ("PLMNTPR_ID", "EQP_ID", "EQPLAN_proxima_fecha", "EQPLAN_actualizado_el")
      VALUES (NEW."PLMNTPR_ID", NEW."EQUIPO_ID", v_proxima, now())
      ON CONFLICT ("PLMNTPR_ID", "EQP_ID")
      DO UPDATE SET "EQPLAN_proxima_fecha" = v_proxima, "EQPLAN_actualizado_el" = now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reprogramar_or_preventiva_al_cerrar ON public."OR";

CREATE TRIGGER trg_reprogramar_or_preventiva_al_cerrar
AFTER UPDATE OF "OR_estado", "OR_fecha_fin" ON public."OR"
FOR EACH ROW
EXECUTE FUNCTION public.fn_reprogramar_or_preventiva_al_cerrar();

-- ============================================================================
-- 7. TRIGGER: Al completar todas las tareas de una OR -> cerrarla automáticamente
-- ============================================================================
CREATE OR REPLACE FUNCTION public.fn_cerrar_or_al_completar_tareas()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_or_id bigint := NEW."OR_ID";
  v_pendientes integer;
  v_estado_actual integer;
BEGIN
  -- Verificar estado actual de la OR
  SELECT "OR_estado" INTO v_estado_actual
  FROM public."OR"
  WHERE "OR_ID" = v_or_id;

  -- Si la OR está Abierta (0) o Suspendida (2)
  IF v_estado_actual IN (0, 2) THEN
    -- Contar tareas activas no completadas (distintas de 3)
    SELECT COUNT(*) INTO v_pendientes
    FROM public."Linea_Tarea"
    WHERE "OR_ID" = v_or_id
      AND "LINTAR_activo" = true
      AND "LINTAR_estado" <> 3;

    IF v_pendientes = 0 THEN
      UPDATE public."OR"
      SET "OR_estado" = 1,
          "OR_fecha_fin" = now()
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

-- ============================================================================
-- 8. FUNCIÓN CRON DIARIA: Generar ORs programadas cuya fecha llegó
-- ============================================================================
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
    SELECT ep."PLMNTPR_ID", ep."EQP_ID", ep."EQPLAN_proxima_fecha"
    FROM public."Equipo_Plan_Prev" ep
    JOIN public."PlanMantPrev" p ON p."PLMNTPR_ID" = ep."PLMNTPR_ID"
    JOIN public."Equipo" e ON e."EQP_ID" = ep."EQP_ID"
    WHERE ep."EQPLAN_proxima_fecha" IS NOT NULL
      AND ep."EQPLAN_proxima_fecha" <= v_hoy
      AND p."PLMNTPR_activo" = true
      AND e."EQP_activo" = true
  LOOP
    v_nueva_or := public.crear_or_preventiva_individual(v_reg."PLMNTPR_ID", v_reg."EQP_ID", v_reg."EQPLAN_proxima_fecha");
    IF v_nueva_or IS NOT NULL THEN
      v_creadas := v_creadas + 1;
    END IF;
  END LOOP;

  RETURN v_creadas;
END;
$$;

-- Mantener la firma antigua para compatibilidad si alguien la invoca
CREATE OR REPLACE FUNCTION public.generar_ors_planes_preventivos(
  p_plan_id bigint DEFAULT NULL,
  p_solo_hoy boolean DEFAULT false
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN public.generar_ors_planes_preventivos_diario();
END;
$$;

-- Programar cron diario si pg_cron está activo
DO $$
DECLARE
  v_job_id bigint;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    FOR v_job_id IN
      SELECT jobid FROM cron.job WHERE jobname = 'generar-ors-planes-preventivos'
    LOOP
      PERFORM cron.unschedule(v_job_id);
    END LOOP;

    PERFORM cron.schedule(
      'generar-ors-planes-preventivos',
      '0 3 * * *',
      'SELECT public.generar_ors_planes_preventivos_diario();'
    );
  END IF;
END;
$$;

-- Backfill inicial para planes y equipos existentes
DO $$
DECLARE
  v_plan record;
  v_eq record;
BEGIN
  FOR v_plan IN SELECT "PLMNTPR_ID", "TEQ_ID" FROM public."PlanMantPrev" WHERE "PLMNTPR_activo" = true LOOP
    FOR v_eq IN SELECT "EQP_ID" FROM public."Equipo" WHERE "TEQ_ID" = v_plan."TEQ_ID" AND "EQP_activo" = true LOOP
      INSERT INTO public."Equipo_Plan_Prev" ("PLMNTPR_ID", "EQP_ID", "EQPLAN_proxima_fecha")
      VALUES (v_plan."PLMNTPR_ID", v_eq."EQP_ID", NULL)
      ON CONFLICT DO NOTHING;
    END LOOP;
  END LOOP;
END;
$$;

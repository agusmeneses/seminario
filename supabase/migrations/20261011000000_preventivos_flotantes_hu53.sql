-- Migración: Lógica de Mantenimiento Preventivo Flotante (HU-53)
-- 1. Tabla de cronograma por equipo y plan (Equipo_Plan_Prev)
-- 2. Asignación de tareas opcional (técnico y empresa externa nullable)
-- 3. Creación inmediata de ORs hoy para todos los equipos existentes al crear un plan
-- 4. Programación para equipos nuevos: fecha_compra + período
-- 5. Reprogramación flotante al completar/cerrar una OR: fecha_fin + período
-- 6. Cierre automático de OR cuando todas sus líneas de tarea se completan
-- 7. Función y cron diario para disparar las ORs cuando llega su fecha programada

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

ALTER TABLE public."Equipo_Plan_Prev" ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
      AND tablename = 'Equipo_Plan_Prev' 
      AND policyname = 'Equipo_Plan_Prev total'
  ) THEN
    CREATE POLICY "Equipo_Plan_Prev total"
      ON public."Equipo_Plan_Prev" FOR ALL
      USING (true) WITH CHECK (true);
  END IF;
END $$;

-- Asegurar columna EMP_CUIT en PlanMantPrev por compatibilidad
ALTER TABLE public."PlanMantPrev"
  ADD COLUMN IF NOT EXISTS "EMP_CUIT" numeric NULL;

-- Permitir que las columnas de asignación sean opcionales (NULL)
ALTER TABLE public."Tareas_Generica_Plan"
  ALTER COLUMN "TEC_LEG" DROP NOT NULL,
  ALTER COLUMN "EMPEX_CUIT" DROP NOT NULL;

ALTER TABLE public."Linea_Tarea"
  ALTER COLUMN "TEC_LEG" DROP NOT NULL,
  ALTER COLUMN "EMPEX_CUIT" DROP NOT NULL;

-- Permitir que las tareas puedan crearse sin asignar inicialmente (ambos NULL),
-- pero nunca ambos asignados simultáneamente
ALTER TABLE public."Linea_Tarea"
  DROP CONSTRAINT IF EXISTS check_asignacion_valida;

ALTER TABLE public."Linea_Tarea"
  ADD CONSTRAINT check_asignacion_valida
  CHECK (NOT ("TEC_LEG" IS NOT NULL AND "EMPEX_CUIT" IS NOT NULL));

-- Asegurar columna fecha programada en OR
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
      AND table_name = 'OR' 
      AND column_name = 'OR_fecha_programada'
  ) THEN
    ALTER TABLE public."OR" ADD COLUMN "OR_fecha_programada" date NULL;
  END IF;
END $$;

-- ============================================================================
-- 2. FUNCIÓN: Calcular fecha base + período con ajuste seguro de fin de mes
-- ============================================================================
CREATE OR REPLACE FUNCTION public.calcular_proxima_fecha_flotante(
  p_fecha_base date,
  p_periodo integer
)
RETURNS date
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_mes_objetivo date;
  v_ultimo_dia integer;
BEGIN
  IF p_periodo IS NULL OR p_periodo <= 0 THEN
    RETURN p_fecha_base;
  END IF;

  v_mes_objetivo := (date_trunc('month', p_fecha_base)::date + make_interval(months => p_periodo))::date;
  v_ultimo_dia := EXTRACT(DAY FROM (v_mes_objetivo + INTERVAL '1 month - 1 day'))::integer;

  RETURN make_date(
    EXTRACT(YEAR FROM v_mes_objetivo)::integer,
    EXTRACT(MONTH FROM v_mes_objetivo)::integer,
    LEAST(EXTRACT(DAY FROM p_fecha_base)::integer, v_ultimo_dia)
  );
END;
$$;

-- ============================================================================
-- 3. FUNCIÓN: Crear una OR preventiva individual e instanciar sus tareas
-- ============================================================================
DROP FUNCTION IF EXISTS public.crear_or_preventiva_individual(bigint, bigint, date);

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
  -- Obtener información del plan preventivo
  SELECT "PLMNTPR_ID", "PLMNTPR_descripcion", "ADM_LEG"
  INTO v_plan
  FROM public."PlanMantPrev"
  WHERE "PLMNTPR_ID" = p_plan_id;

  IF NOT FOUND THEN
    RAISE WARNING 'Plan % no encontrado.', p_plan_id;
    RETURN NULL;
  END IF;

  -- Obtener CUIT de la empresa del administrador del plan si existe, o valor por defecto
  v_emp_cuit := NULL;
  IF v_plan."ADM_LEG" IS NOT NULL THEN
    SELECT "EMP_CUIT" INTO v_emp_cuit FROM public."Admin" WHERE "ADM_LEG" = v_plan."ADM_LEG";
  END IF;
  IF v_emp_cuit IS NULL THEN
    v_emp_cuit := 20429945284;
  END IF;

  -- Verificar si al menos una tarea del plan tiene técnico o empresa asignada
  SELECT EXISTS (
    SELECT 1
    FROM public."Tareas_Generica_Plan"
    WHERE "PLNMNTPR_ID" = p_plan_id
      AND "TARGENPLAN_activo" = true
      AND ("TEC_LEG" IS NOT NULL OR "EMPEX_CUIT" IS NOT NULL)
  ) INTO v_tiene_asignacion;

  -- 1. Insertar la Orden de Reparación individual
  -- Si no tiene ningún técnico o empresa asignada, queda en estado 4 (Pendiente)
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
    0, -- Prioridad Baja por defecto en preventivos
    CASE WHEN v_tiene_asignacion THEN 0 ELSE 4 END, -- 0: Abierta, 4: Pendiente si no tiene a nadie asignado
    now(),
    NULL,
    true,
    p_plan_id,
    v_plan."ADM_LEG",
    v_emp_cuit,
    COALESCE(p_fecha_programada, v_hoy)
  )
  RETURNING "OR_ID" INTO v_or_id;

  -- 2. Copiar las tareas asociadas del plan preventivo a Linea_Tarea
  FOR v_tarea IN
    SELECT "TAR_ID", "TEC_LEG", "EMPEX_CUIT"
    FROM public."Tareas_Generica_Plan"
    WHERE "PLNMNTPR_ID" = p_plan_id
      AND "TARGENPLAN_activo" = true
    ORDER BY "TARGENPLAN_ID"
  LOOP
    v_num_linea := v_num_linea + 1;

    -- Obtener CUIT de empresa del técnico si lo tuviera, sino de la empresa administradora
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
      0, -- Pendiente
      v_emp_cuit_linea,
      true;
  END LOOP;

  -- 3. Al generarse la OR, el cronograma queda en NULL (OR activa en curso)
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
  v_tiene_or_abierta boolean;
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
      -- Para cada equipo activo existente del tipo de equipo
      FOR v_equipo IN
        SELECT "EQP_ID", "EQP_estado"
        FROM public."Equipo"
        WHERE "TEQ_ID" = v_plan."TEQ_ID"
          AND "EQP_activo" = true
      LOOP
        -- Verificar si ya tiene alguna OR abierta, en curso o suspendida
        SELECT EXISTS (
          SELECT 1 FROM public."OR" o
          WHERE o."EQUIPO_ID" = v_equipo."EQP_ID"
            AND o."OR_activo" = true
            AND o."OR_estado" IN (0, 2, 4)
        ) INTO v_tiene_or_abierta;

        -- Regla de negocio: Solo generar OR hoy si el equipo está Funcional (0) y no tiene otra OR activa
        IF COALESCE(v_equipo."EQP_estado", 0) = 0 AND NOT v_tiene_or_abierta THEN
          PERFORM public.crear_or_preventiva_individual(v_plan."PLMNTPR_ID", v_equipo."EQP_ID", v_hoy);
        ELSE
          -- Si está En mantenimiento (1), Fuera de servicio (2) o con OR abierta,
          -- no crear OR simultánea; se agenda en espera hasta que el equipo vuelva a Funcional.
          INSERT INTO public."Equipo_Plan_Prev" ("PLMNTPR_ID", "EQP_ID", "EQPLAN_proxima_fecha", "EQPLAN_actualizado_el")
          VALUES (v_plan."PLMNTPR_ID", v_equipo."EQP_ID", NULL, now())
          ON CONFLICT ("PLMNTPR_ID", "EQP_ID")
          DO UPDATE SET "EQPLAN_proxima_fecha" = NULL, "EQPLAN_actualizado_el" = now();
        END IF;
      END LOOP;
    END IF;
  END LOOP;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_inicializar_plan_preventivo ON public."Tareas_Generica_Plan";

CREATE TRIGGER trg_inicializar_plan_preventivo
AFTER INSERT ON public."Tareas_Generica_Plan"
REFERENCING NEW TABLE AS filas_nuevas
FOR EACH STATEMENT
EXECUTE FUNCTION public.fn_inicializar_plan_preventivo();

-- ============================================================================
-- 5. TRIGGER: Al dar de alta un EQUIPO NUEVO -> programar su 1.ª OR para fecha_compra + período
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

      -- Si la fecha calculada ya cayó en el pasado o cae hoy, se genera de inmediato
      IF v_proxima <= v_hoy THEN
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
  v_proxima date;
BEGIN
  -- 1. Si la OR pasa a Cerrada (1) o Cancelada (3)
  IF NEW."OR_estado" IN (1, 3) AND (OLD."OR_estado" IS DISTINCT FROM NEW."OR_estado") THEN
    -- Si el equipo ya no tiene ninguna otra OR abierta ni suspendida, vuelve a Funcional (0)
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

  -- 2. Si era una OR preventiva que pasa a estado Cerrada (1), reprogramar su próximo hito flotante
  IF NEW."PLMNTPR_ID" IS NOT NULL AND NEW."OR_estado" = 1 AND (OLD."OR_estado" IS DISTINCT FROM 1) THEN
    SELECT "PLMNTPR_periodo" INTO v_periodo
    FROM public."PlanMantPrev"
    WHERE "PLMNTPR_ID" = NEW."PLMNTPR_ID";

    IF v_periodo IS NOT NULL AND v_periodo > 0 THEN
      v_fecha_cierre := COALESCE(NEW."OR_fecha_fin"::date, (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date);
      v_proxima := public.calcular_proxima_fecha_flotante(v_fecha_cierre, v_periodo);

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
    -- Contar tareas activas no completadas (distintas de 3: Completada)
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
-- 8. TRIGGER: Sincronizar estado de OR preventiva según asignación de técnicos
-- ============================================================================
-- Si una OR preventiva no tiene ningún técnico o empresa asignada -> pasa a Pendiente (4).
-- En cuanto se le asigna un responsable a alguna de sus tareas -> pasa a Abierta (0).
CREATE OR REPLACE FUNCTION public.fn_sincronizar_estado_preventivo_al_asignar()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_or_id bigint := COALESCE(NEW."OR_ID", OLD."OR_ID");
  v_plm_id bigint;
  v_estado_actual integer;
  v_tiene_asignacion boolean;
BEGIN
  SELECT "PLMNTPR_ID", "OR_estado"
  INTO v_plm_id, v_estado_actual
  FROM public."OR"
  WHERE "OR_ID" = v_or_id;

  -- Solo aplica a ORs generadas por un plan preventivo que estén en Abierta (0) o Pendiente (4)
  IF v_plm_id IS NOT NULL AND v_estado_actual IN (0, 4) THEN
    SELECT EXISTS (
      SELECT 1
      FROM public."Linea_Tarea"
      WHERE "OR_ID" = v_or_id
        AND "LINTAR_activo" = true
        AND ("TEC_LEG" IS NOT NULL OR "EMPEX_CUIT" IS NOT NULL)
    ) INTO v_tiene_asignacion;

    IF v_tiene_asignacion AND v_estado_actual = 4 THEN
      UPDATE public."OR"
      SET "OR_estado" = 0
      WHERE "OR_ID" = v_or_id;
    ELSIF NOT v_tiene_asignacion AND v_estado_actual = 0 THEN
      UPDATE public."OR"
      SET "OR_estado" = 4
      WHERE "OR_ID" = v_or_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sincronizar_estado_preventivo_al_asignar ON public."Linea_Tarea";

CREATE TRIGGER trg_sincronizar_estado_preventivo_al_asignar
AFTER INSERT OR UPDATE OF "TEC_LEG", "EMPEX_CUIT", "LINTAR_activo" ON public."Linea_Tarea"
FOR EACH ROW
EXECUTE FUNCTION public.fn_sincronizar_estado_preventivo_al_asignar();

-- ============================================================================
-- 9. TRIGGER: Al inhabilitar un plan preventivo -> cancelar ORs no iniciadas y limpiar cronograma
-- ============================================================================
CREATE OR REPLACE FUNCTION public.fn_inhabilitar_plan_preventivo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW."PLMNTPR_activo" = false AND (OLD."PLMNTPR_activo" IS DISTINCT FROM false) THEN
    -- Cancelar ORs preventivas abiertas o pendientes que no hayan iniciado (sin tareas 1: En curso o 3: Completada)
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

    -- Suspender tareas de las ORs canceladas
    UPDATE public."Linea_Tarea" lt
    SET "LINTAR_estado" = 2
    FROM public."OR" o
    WHERE lt."OR_ID" = o."OR_ID"
      AND o."PLMNTPR_ID" = NEW."PLMNTPR_ID"
      AND o."OR_estado" = 3
      AND lt."LINTAR_activo" = true
      AND lt."LINTAR_estado" = 0;

    -- Limpiar fechas del cronograma
    UPDATE public."Equipo_Plan_Prev"
    SET "EQPLAN_proxima_fecha" = NULL,
        "EQPLAN_actualizado_el" = now()
    WHERE "PLMNTPR_ID" = NEW."PLMNTPR_ID";
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_inhabilitar_plan_preventivo ON public."PlanMantPrev";

CREATE TRIGGER trg_inhabilitar_plan_preventivo
AFTER UPDATE OF "PLMNTPR_activo" ON public."PlanMantPrev"
FOR EACH ROW
EXECUTE FUNCTION public.fn_inhabilitar_plan_preventivo();

-- ============================================================================
-- 10. FUNCIÓN CRON DIARIA: Generar ORs programadas cuya fecha llegó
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
      AND COALESCE(e."EQP_estado", 0) = 0
      AND NOT EXISTS (
        SELECT 1 FROM public."OR" o
        WHERE o."EQUIPO_ID" = ep."EQP_ID"
          AND o."OR_activo" = true
          AND o."OR_estado" IN (0, 2, 4)
      )
  LOOP
    v_nueva_or := public.crear_or_preventiva_individual(v_reg."PLMNTPR_ID", v_reg."EQP_ID", v_reg."EQPLAN_proxima_fecha");
    IF v_nueva_or IS NOT NULL THEN
      v_creadas := v_creadas + 1;
    END IF;
  END LOOP;

  RETURN v_creadas;
END;
$$;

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

-- Backfill inicial para registrar en el cronograma los equipos y planes existentes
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

  -- Actualizar ORs preventivas existentes sin asignación de técnicos al estado Pendiente (4)
  UPDATE public."OR" o
  SET "OR_estado" = 4
  WHERE o."PLMNTPR_ID" IS NOT NULL
    AND o."OR_estado" = 0
    AND NOT EXISTS (
      SELECT 1 FROM public."Linea_Tarea" lt
      WHERE lt."OR_ID" = o."OR_ID"
        AND lt."LINTAR_activo" = true
        AND (lt."TEC_LEG" IS NOT NULL OR lt."EMPEX_CUIT" IS NOT NULL)
    );

  -- Cancelar ORs preventivas no iniciadas pertenecientes a planes ya inhabilitados
  UPDATE public."OR" o
  SET "OR_estado" = 3,
      "OR_fecha_fin" = now()
  WHERE o."PLMNTPR_ID" IN (
      SELECT "PLMNTPR_ID" FROM public."PlanMantPrev" WHERE "PLMNTPR_activo" = false
    )
    AND o."OR_estado" IN (0, 4)
    AND NOT EXISTS (
      SELECT 1 FROM public."Linea_Tarea" lt
      WHERE lt."OR_ID" = o."OR_ID"
        AND lt."LINTAR_activo" = true
        AND lt."LINTAR_estado" IN (1, 3)
    );
END;
$$;

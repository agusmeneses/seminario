-- HU-53: genera una OR por equipo y por ocurrencia de un plan preventivo.
-- La inserción de las tareas del plan dispara la primera generación de forma
-- inmediata si hoy coincide con una fecha del ciclo; pg_cron cubre lo siguiente.
-- Las ocurrencias se calculan en meses calendario y se ajustan al último día
-- del mes cuando el día original no existe (por ejemplo, 31 de enero -> 28/29 de febrero).

ALTER TABLE public."OR"
  ADD COLUMN IF NOT EXISTS "OR_fecha_programada" date NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_or_plan_equipo_fecha_programada
  ON public."OR" ("PLMNTPR_ID", "EQUIPO_ID", "OR_fecha_programada")
  WHERE "PLMNTPR_ID" IS NOT NULL AND "OR_fecha_programada" IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_or_fecha_programada
  ON public."OR" ("OR_fecha_programada")
  WHERE "OR_fecha_programada" IS NOT NULL;

-- Fija la fecha de activación una sola vez para no crear OR retroactivas
-- anteriores al despliegue de HU-53 en planes que ya estaban vigentes.
CREATE TABLE IF NOT EXISTS public.hu53_configuracion_generacion_or (
  id smallint PRIMARY KEY CHECK (id = 1),
  fecha_activacion date NOT NULL
);

INSERT INTO public.hu53_configuracion_generacion_or (id, fecha_activacion)
VALUES (1, (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date)
ON CONFLICT (id) DO NOTHING;

REVOKE ALL ON TABLE public.hu53_configuracion_generacion_or FROM PUBLIC, anon, authenticated;
ALTER TABLE public.hu53_configuracion_generacion_or ENABLE ROW LEVEL SECURITY;

-- La primera versión tipaba el ID como integer; se elimina para evitar dos
-- sobrecargas ambiguas al llamar la función con NULL desde pg_cron.
DROP FUNCTION IF EXISTS public.generar_ors_planes_preventivos(integer, boolean);

CREATE OR REPLACE FUNCTION public.generar_ors_planes_preventivos(
  p_plan_id bigint DEFAULT NULL,
  p_solo_hoy boolean DEFAULT false
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_fecha_hoy date := (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date;
  v_fecha_activacion date;
  v_plan record;
  v_equipo_id bigint;
  v_tarea record;
  v_diferencia_meses integer;
  v_ultima_ocurrencia integer;
  v_indice_ocurrencia integer;
  v_desfase_meses integer;
  v_mes_objetivo date;
  v_fecha_programada date;
  v_ultimo_dia_mes integer;
  v_or_id bigint;
  v_numero_linea integer;
  v_empresa_linea bigint;
  v_creadas integer := 0;
BEGIN
  SELECT fecha_activacion
  INTO v_fecha_activacion
  FROM public.hu53_configuracion_generacion_or
  WHERE id = 1;

  IF v_fecha_activacion IS NULL THEN
    RAISE EXCEPTION 'No se encontró la fecha de activación de la generación de OR.';
  END IF;

  FOR v_plan IN
    SELECT
      p."PLMNTPR_ID",
      p."TEQ_ID",
      p."PLMNTPR_descripcion",
      p."PLMNTPR_periodo",
      p."PLMNTPR_fecha_inicio",
      p."ADM_LEG",
      a."EMP_CUIT"
    FROM public."PlanMantPrev" AS p
    LEFT JOIN public."Admin" AS a ON a."ADM_LEG" = p."ADM_LEG"
    WHERE p."PLMNTPR_activo" = true
      AND p."PLMNTPR_periodo" > 0
      AND p."PLMNTPR_fecha_inicio" <= v_fecha_hoy
      AND (p_plan_id IS NULL OR p."PLMNTPR_ID" = p_plan_id)
      AND EXISTS (
        SELECT 1
        FROM public."Tareas_Generica_Plan" AS tgp
        WHERE tgp."PLNMNTPR_ID" = p."PLMNTPR_ID"
          AND tgp."TARGENPLAN_activo" = true
      )
  LOOP
    v_diferencia_meses :=
      (EXTRACT(YEAR FROM v_fecha_hoy)::integer - EXTRACT(YEAR FROM v_plan."PLMNTPR_fecha_inicio")::integer) * 12
      + EXTRACT(MONTH FROM v_fecha_hoy)::integer
      - EXTRACT(MONTH FROM v_plan."PLMNTPR_fecha_inicio")::integer;
    v_ultima_ocurrencia := v_diferencia_meses / v_plan."PLMNTPR_periodo";

    FOR v_indice_ocurrencia IN 0..v_ultima_ocurrencia LOOP
      v_desfase_meses := v_indice_ocurrencia * v_plan."PLMNTPR_periodo";
      v_mes_objetivo := (
        date_trunc('month', v_plan."PLMNTPR_fecha_inicio")::date
        + make_interval(months => v_desfase_meses)
      )::date;
      v_ultimo_dia_mes := EXTRACT(
        DAY FROM (v_mes_objetivo + INTERVAL '1 month - 1 day')
      )::integer;
      v_fecha_programada := make_date(
        EXTRACT(YEAR FROM v_mes_objetivo)::integer,
        EXTRACT(MONTH FROM v_mes_objetivo)::integer,
        LEAST(EXTRACT(DAY FROM v_plan."PLMNTPR_fecha_inicio")::integer, v_ultimo_dia_mes)
      );

      IF v_fecha_programada < v_fecha_activacion OR v_fecha_programada > v_fecha_hoy THEN
        CONTINUE;
      END IF;

      -- Al guardar un plan, generar únicamente si hoy coincide exactamente
      -- con una ocurrencia del ciclo; no crear OR por ciclos previos del plan.
      IF p_solo_hoy AND v_fecha_programada <> v_fecha_hoy THEN
        CONTINUE;
      END IF;

      FOR v_equipo_id IN
        SELECT "EQP_ID"
        FROM public."Equipo"
        WHERE "TEQ_ID" = v_plan."TEQ_ID"
          AND "EQP_activo" = true
      LOOP
        v_or_id := NULL;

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
          v_equipo_id,
          v_plan."ADM_LEG",
          v_plan."EMP_CUIT",
          v_plan."PLMNTPR_descripcion",
          0,
          1,
          now(),
          NULL,
          true,
          v_fecha_programada
        )
        ON CONFLICT ("PLMNTPR_ID", "EQUIPO_ID", "OR_fecha_programada")
          WHERE "PLMNTPR_ID" IS NOT NULL AND "OR_fecha_programada" IS NOT NULL
        DO NOTHING
        RETURNING "OR_ID" INTO v_or_id;

        IF v_or_id IS NULL THEN
          CONTINUE;
        END IF;

        v_numero_linea := 0;
        FOR v_tarea IN
          SELECT tgp."TAR_ID", tgp."TEC_LEG", tgp."EMPEX_CUIT"
          FROM public."Tareas_Generica_Plan" AS tgp
          WHERE tgp."PLNMNTPR_ID" = v_plan."PLMNTPR_ID"
            AND tgp."TARGENPLAN_activo" = true
          ORDER BY tgp."TARGENPLAN_ID"
        LOOP
          v_numero_linea := v_numero_linea + 1;
          SELECT COALESCE(t."EMP_CUIT", v_plan."EMP_CUIT", 20429945284)
          INTO v_empresa_linea
          FROM (SELECT 1) AS base
          LEFT JOIN public."Tecnico" AS t ON t."TEC_LEG" = v_tarea."TEC_LEG";

          -- jsonb_populate_record convierte LINTAR_NRO según el tipo real
          -- definido en Supabase (la app ya envía este identificador como ISO).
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
            linea."OR_ID",
            linea."LINTAR_NRO",
            linea."TAR_ID",
            linea."TEC_LEG",
            linea."EMPEX_CUIT",
            linea."LINTAR_fecha_hr_ini_estimada",
            linea."LINTAR_fecha_hr_fin_estimada",
            linea."LINTAR_fecha_hr_ini_real",
            linea."LINTAR_fecha_hr_fin_real",
            linea."LINTAR_estado",
            linea."EMP_CUIT",
            linea."LINTAR_activo"
          FROM jsonb_populate_record(
            NULL::public."Linea_Tarea",
            jsonb_build_object(
              'OR_ID', v_or_id,
              'LINTAR_NRO', to_char(
                (clock_timestamp() AT TIME ZONE 'UTC') + (v_numero_linea * INTERVAL '1 millisecond'),
                'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
              ),
              'TAR_ID', v_tarea."TAR_ID",
              'TEC_LEG', v_tarea."TEC_LEG",
              'EMPEX_CUIT', v_tarea."EMPEX_CUIT",
              'LINTAR_fecha_hr_ini_estimada', NULL,
              'LINTAR_fecha_hr_fin_estimada', NULL,
              'LINTAR_fecha_hr_ini_real', NULL,
              'LINTAR_fecha_hr_fin_real', NULL,
              'LINTAR_estado', 0,
              'EMP_CUIT', v_empresa_linea,
              'LINTAR_activo', true
            )
          ) AS linea;
        END LOOP;

        v_creadas := v_creadas + 1;
      END LOOP;
    END LOOP;
  END LOOP;

  RETURN v_creadas;
END;
$$;

REVOKE ALL ON FUNCTION public.generar_ors_planes_preventivos(bigint, boolean) FROM PUBLIC, anon, authenticated;

-- Al terminar de insertar el conjunto de tareas de un plan, genera una OR en el
-- mismo guardado si hoy es una fecha del ciclo. La tabla de transición
-- permite esperar hasta que todas las tareas de la inserción estén disponibles.
CREATE OR REPLACE FUNCTION public.generar_ors_plan_al_cargar_tareas()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_plan_id bigint;
BEGIN
  FOR v_plan_id IN
    SELECT DISTINCT "PLNMNTPR_ID"
    FROM filas_nuevas
  LOOP
    PERFORM public.generar_ors_planes_preventivos(v_plan_id, true);
  END LOOP;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.generar_ors_plan_al_cargar_tareas() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_generar_or_plan_al_cargar_tareas
  ON public."Tareas_Generica_Plan";

CREATE TRIGGER trg_generar_or_plan_al_cargar_tareas
AFTER INSERT ON public."Tareas_Generica_Plan"
REFERENCING NEW TABLE AS filas_nuevas
FOR EACH STATEMENT
EXECUTE FUNCTION public.generar_ors_plan_al_cargar_tareas();

-- Supabase Cron ejecuta la generación diariamente a las 03:00 UTC (00:00 Argentina).
CREATE EXTENSION IF NOT EXISTS pg_cron;

DO $$
DECLARE
  v_job_id bigint;
BEGIN
  FOR v_job_id IN
    SELECT jobid FROM cron.job WHERE jobname = 'generar-ors-planes-preventivos'
  LOOP
    PERFORM cron.unschedule(v_job_id);
  END LOOP;

  PERFORM cron.schedule(
    'generar-ors-planes-preventivos',
    '0 3 * * *',
    'SELECT public.generar_ors_planes_preventivos(NULL, false);'
  );
END;
$$;

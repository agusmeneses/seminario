-- La limpieza de la BD eliminó LINTAR_fecha_hr_ini_estimada y LINTAR_fecha_hr_fin_estimada de
-- Linea_Tarea, pero crear_or_preventiva_individual las seguía insertando y fallaba al generar ORs.
CREATE OR REPLACE FUNCTION public.crear_or_preventiva_individual(p_plan_id bigint, p_equipo_id bigint, p_fecha_programada date DEFAULT NULL::date)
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

  -- Al generarse la OR, el cronograma queda en NULL (OR activa en curso)
  INSERT INTO public."Historial_Mantenimiento_Preventivo" ("PLMNTPR_ID", "EQP_ID", "HMP_fecha_hora", "HMP_activo")
  VALUES (p_plan_id, p_equipo_id, NULL, true)
  ON CONFLICT ("PLMNTPR_ID", "EQP_ID")
  DO UPDATE SET "HMP_fecha_hora" = NULL, "HMP_activo" = true;

  RETURN v_or_id;
END;
$function$;
